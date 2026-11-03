// Shared logic for read-prescription: what a request may hold, what Gemini is asked, and how its
// answer is cleaned. Loaded by the Deno function and by Jest, so it has NO imports and uses no Deno
// or React Native APIs.
//
// Sukoon never gives dose advice, so a reading carries medicine names only. Strengths, doses and
// timings are cut away here, even when the model sends them.

export type RxRequest = { mimeType: 'image/jpeg'; data: string };
export type RxReading = { doctor: string; visitDate: string; medicines: string[] };

/** The longest base64 photo accepted, in characters (about 2.2 MB of JPEG). */
export const MAX_RX_BYTES = 3_000_000;
export const RX_MAX_MEDICINES = 15;
const MAX_MEDICINE_CHARS = 60;
const MAX_DOCTOR_CHARS = 80;

type Obj = Record<string, unknown>;
const isObj = (value: unknown): value is Obj => typeof value === 'object' && value !== null && !Array.isArray(value);

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** A copy of the request holding only the photo, or the reason it was refused. */
export function validateRxRequest(body: unknown): RxRequest | string {
  if (!isObj(body)) return 'The request must be an object.';
  if (body.mimeType !== 'image/jpeg') return 'The photo must be a JPEG.';
  const data = body.data;
  if (typeof data !== 'string' || data.length === 0) return 'A photo is required.';
  if (data.length > MAX_RX_BYTES) return 'The photo is too large.';
  if (data.length % 4 !== 0 || !BASE64.test(data)) return 'The photo must be base64.';
  return { mimeType: 'image/jpeg', data };
}

const INSTRUCTION = [
  'You read a photo of a doctor\'s prescription for an Indian family app. Reply with JSON only.',
  '- doctor: the doctor\'s name as written (with "Dr." if it is there), or "" if you cannot read it.',
  '- visitDate: the date on the prescription as YYYY-MM-DD, or "" if there is none or you are not sure.',
  '- medicines: the medicine names only, one per entry, as written. Names only: never a strength, a dose, an amount, a number of tablets or a timing.',
  '- Never include the patient\'s name, age, address, phone number or anything else about them.',
  '- If the photo is not a prescription, return empty values.',
].join('\n');

const RX_SCHEMA = {
  type: 'OBJECT',
  properties: {
    doctor: { type: 'STRING' },
    visitDate: { type: 'STRING' },
    medicines: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['doctor', 'visitDate', 'medicines'],
};

/** The body for Gemini's generateContent: the instruction, the photo inline, and the JSON schema. */
export function rxGeminiBody(req: RxRequest): object {
  return {
    systemInstruction: { parts: [{ text: INSTRUCTION }] },
    contents: [
      {
        role: 'user',
        parts: [{ text: 'Read this prescription.' }, { inlineData: { mimeType: req.mimeType, data: req.data } }],
      },
    ],
    generationConfig: { responseMimeType: 'application/json', responseSchema: RX_SCHEMA, temperature: 0 },
  };
}

// The form word in front of a name: "Tab.", "Cap", "Syp." and the like.
const FORM_PREFIX = /^(?:tabs?|tablets?|caps?|capsules?|syp|syrup|inj|injection|oint|ointment|drops?|susp)\.?(?:\s+|$)/i;
// A word that starts the dose part: an amount, a unit, a shorthand frequency or a timing.
const DOSE_WORD =
  /^(?:mg|mcg|ml|g|gm|iu|units?|bd|bid|tds|tid|od|qid|sos|hs|stat|prn|x|once|twice|thrice|daily|times|morning|night|after|before|with|for|din|roz|baar|subah|shaam|raat|khane)$/i;

/** The name part of one medicine line, cut at its first number or dose word; "" when no name is left. */
export function medicineName(raw: string): string {
  const words = raw.trim().replace(/\s+/g, ' ').replace(FORM_PREFIX, '').split(' ');
  const name: string[] = [];
  for (const word of words) {
    if (word === '' || DOSE_WORD.test(word.replace(/[.,;:]+$/, ''))) break;
    const digit = word.search(/\d/);
    // Cut at the first digit, even inside a word ("Dolo-650" is Dolo), and stop there.
    if (digit >= 0) {
      const before = word.slice(0, digit).replace(/[-./]+$/, '');
      if (before !== '') name.push(before);
      break;
    }
    name.push(word);
  }
  const text = name.join(' ').replace(/[.,;:-]+$/, '');
  return text.length > MAX_MEDICINE_CHARS ? '' : text;
}

// A doctor line that reads like a dose ("Take 2 tablets daily") is not a doctor's name.
const DOSE_LIKE =
  /\b\d+\s*(?:mg|mcg|ml|g|tablets?|tabs?|capsules?|drops?)\b|\b(?:take|tablets?|capsules?|dose|daily|twice|thrice)\b/i;

/** A real calendar date in YYYY-MM-DD that is not after `today`, else "". */
function cleanDate(value: unknown, today: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const real = date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  return real && value <= today ? value : '';
}

/** The model's answer as a clean reading, or null when it is not the agreed shape. `today` is YYYY-MM-DD. */
export function parseRxReading(text: string, today: string): RxReading | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(data)) return null;
  if (data.medicines !== undefined && !Array.isArray(data.medicines)) return null;

  const rawDoctor = typeof data.doctor === 'string' ? data.doctor.trim().replace(/\s+/g, ' ') : '';
  const doctor = DOSE_LIKE.test(rawDoctor) ? '' : rawDoctor.slice(0, MAX_DOCTOR_CHARS);

  const medicines: string[] = [];
  const seen = new Set<string>();
  for (const item of (data.medicines as unknown[] | undefined) ?? []) {
    if (typeof item !== 'string') continue;
    const name = medicineName(item);
    const key = name.toLowerCase();
    if (name === '' || seen.has(key)) continue;
    seen.add(key);
    medicines.push(name);
    if (medicines.length === RX_MAX_MEDICINES) break;
  }

  return { doctor, visitDate: cleanDate(data.visitDate, today), medicines };
}
