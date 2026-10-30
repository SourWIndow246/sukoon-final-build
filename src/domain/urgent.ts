// Emergency-wording backstop. It is a safety net for the practice chat and check-ins,
// not a clinical decision engine and not the complete safety screen. It deliberately
// catches only clear danger; generic chest pain or a named disease needs a person
// (or a model) to judge the context.
// Ported from sukoon-android (src/policy.mjs). What is new: the text is normalised first (see
// normaliseForMatching), the fragments accept the way people type on a phone (no apostrophe,
// "nhi" for "nahi", either nasal mark or none, extra spaces), and more clear dangers are caught
// in English, Hinglish and Hindi: collapse, seizure, self-harm, poison, snake bite, choking and
// blue lips (final review C3).
//
// Marks that change a word (nasal marks, nukta) are written as escapes, so no editor can swap one
// spelling for another.

/** Characters that take no space: zero-width space, non-joiner, joiner, and the byte-order mark. */
const ZERO_WIDTH = /[\u200B-\u200D\uFEFF]/g;
/** What phone keyboards type in place of a plain apostrophe: curly, reversed, modifier letter, fullwidth. */
const APOSTROPHES = /[\u2018\u2019\u201B\u02BC\uFF07]/g;

/** Unicode NFC, or the text as it is on a JavaScript engine that cannot normalise. */
function composed(text: string): string {
  try {
    return text.normalize('NFC');
  } catch {
    return text;
  }
}

/**
 * The text as the patterns below expect it: zero-width characters removed, Unicode composed (NFC),
 * curly apostrophes made plain, every run of white space one space, lower case.
 */
export function normaliseForMatching(text: string): string {
  return composed(text.replace(ZERO_WIDTH, ''))
    .replace(APOSTROPHES, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// Building blocks for the patterns, as regular-expression source.
/** "nahi" as people type it: nahi, nahin, nhi, nai, ni, nahee. */
const NAHI = String.raw`n(?:a|aa)?h?(?:i+|ee)n?`;
/** "saans" (breath) as people type it: saans, sans, saas, saanse. */
const SAANS = String.raw`\bsa+n?s(?:e|ein)?`;
/** "khoon" (blood): khoon, khun, ख\u093Cून typed in Roman letters. */
const KHOON = String.raw`\bkh?(?:oo|u)n\b`;
/** नही\u0902, with either nasal mark or none. */
const NAHIN_HI = 'नही[\u0901\u0902]?';
/** सा\u0901स, with either nasal mark or none. */
const SAANS_HI = 'सा[\u0901\u0902]?स';
/** ब\u0902द (stopped), spelled with the nasal mark or with न्. */
const BAND_HI = '(?:ब\u0902द|बन्द)';
/** Pregnant: pregnant, pregnancy, garbhvati, गर्भवती, प्रेग्नेंट. */
const PREGNANT = '(?:pregnan|garbh|गर्भ|प्रेग्न)';
/** Bleeding or blood: bleed, khoon, ख़ून, ब्लीडिंग, रक्तस्राव. */
const BLEEDING = `(?:bleed|${KHOON}|ख़?ून|ब्लीडिंग|रक्तस्राव)`;
/** Not a Devanagari letter or mark, or the start: where a Hindi word begins. */
const HINDI_START = '(?:^|[^\u0900-\u097F])';

/** Self-harm wording. It is urgent, and `hasSelfHarmWords` reads it on its own. */
const SELF_HARM_FRAGMENTS: RegExp[] = [
  /suicid/,
  /self.harm/,
  /\bwants? to die\b/,
  /\bwanna die\b/,
  /\bkill (?:my|him|her|them)sel(?:f|ves)\b/,
  /\bend (?:my|his|her|their) (?:own )?life\b/,
  /\btake (?:my|his|her|their) own life\b/,
  /\b(?:do not|don't|dont|does not|doesn't|doesnt) want to live\b/,
  // Hinglish: khudkushi, aatmahatya, "marna chahta / chahti hoon", "jeena nahi chahta"
  /\bkhud ?kh?ush?i\b/,
  /\ba+tm?a ?hatya\b/,
  /\bmar(?:na|ne) chah(?:ta|ti|te|tha|thi|the)\b/,
  /\bmar ja+na chah/,
  new RegExp(String.raw`\bj(?:ee|i|ii)na ${NAHI} chah`),
  // Hindi: आत्महत्या, ख\u093Cुदकुशी, "मरना चाहता / चाहती हू\u0901", "जीना नही\u0902 चाहता"
  /आत्महत्या/,
  /ख\u093C?ुदकुशी/,
  /मर(?:ना|ने) चाह/,
  /मर जाना चाह/,
  new RegExp(`जीना ${NAHIN_HI} चाह`),
];

/**
 * Wording that signals an emergency. The fragments are joined with "|" below and
 * matched against normalised text. `[^.!?]*` links two phrases inside one sentence only.
 */
const URGENT_FRAGMENTS: RegExp[] = [
  // Breathing
  /\b(?:can't|cant|can ?not|unable to|not able to|couldn't|couldnt|could not)\s?breathe?\b/,
  /struggling to breathe/,
  /severe\s+(?:trouble|difficulty)\s+breathing/,
  /severe\s+(?:shortness of breath|breathlessness)/,
  /\b(?:not|isn't|isnt|wasn't|wasnt|stopped|stop) breathing\b/,
  /\bbreathing (?:has |had )?stopped\b/,
  new RegExp(String.raw`${SAANS} ${NAHI}\b`), // "no breath" (Hinglish)
  new RegExp(String.raw`${SAANS} (?:ruk|band ho) ga(?:yi|yee|i|ya|ye)\b`), // "breath has stopped"
  new RegExp(`${SAANS_HI} ${NAHIN_HI}`), // "no breath" (Hindi)
  new RegExp(`${SAANS_HI} (?:रुक|${BAND_HI} हो) ग`), // "breath has stopped" (Hindi)

  // Chest pain, only when it persists or comes with other warning signs
  /persistent chest pain/,
  /chest pain[^.!?]*(?:sweat|breathless|spreading)/,

  // Unconscious, collapsed, not waking or not responding
  /unconscious/,
  /behosh/, // "unconscious" (Hinglish)
  /बेहोश/, // "unconscious" (Hindi)
  /not waking/,
  /\bfaint(?:ed|ing)\b/,
  /\bpassed out\b/,
  /\bcollaps(?:ed|ing)\b/,
  /\bunresponsive\b/,
  /\bnot respond(?:ing|ive)\b(?! to\b)/, // but not "not responding to medicine"
  new RegExp(String.raw`\bhosh (?:mein |me )?${NAHI}\b`), // "not conscious" (Hinglish)
  new RegExp(String.raw`\bjawab ${NAHI} de`), // "not responding" (Hinglish)
  new RegExp(`${HINDI_START}होश (?:मे\u0902 )?${NAHIN_HI}`), // "not conscious" (Hindi), not बेहोश
  new RegExp(`जवाब ${NAHIN_HI} दे`), // "not responding" (Hindi)

  // Blue lips
  /blue lips/,
  /\blips? (?:are |is |look |looks |turned |turning |went |have gone |have turned )?blue\b/,
  /\bhon?th? neel[aei]\b/, // "lips blue" (Hinglish)
  /हो\u0902?ठ नील/, // "lips blue" (Hindi)

  // Seizure
  /having a seizure/,
  /\b(?:had|has|having|got|getting)\s+(?:an?\s+)?(?:seizure|convulsion)s?\b/,
  /\b(?:convulsing|seizing)\b/,
  /\bfits? (?:aa|aaye|aaya|aayi|aye|aya|aai|pad|pade|pada|padi)/, // "fits are coming" (Hinglish)
  /\bjhat?ke (?:aa|lag|pad)/, // "jerks are coming" (Hinglish)
  /\bdaur[ae] (?:pad|aa|aay|aya|aye)/, // "a fit came on" (Hinglish)
  /\bmirgi ka daura\b/,
  /दौर[ाे] (?:प\u0921\u093C|आ)/, // "a fit came on" (Hindi)
  /मिर्गी का दौरा/,
  /झटके (?:आ|लग)/,

  // One-sided weakness
  /one.side[^.!?]*weak/,

  // Self-harm
  ...SELF_HARM_FRAGMENTS,

  // Bleeding that will not stop, or heavy bleeding
  /bleeding[^.!?]*(?:won't stop|wont stop|will not stop|doesn't stop|doesnt stop|does not stop|cannot stop|can't stop|cant stop|can not stop|not stopping|isn't stopping)/,
  /(?:heavy|uncontrollable)\s+bleeding/,
  /\bbleeding (?:very )?(?:heavily|profusely|a lot)\b/,
  new RegExp(String.raw`${KHOON}[^.!?]*(?:${NAHI} ruk|ruk ${NAHI}|band ${NAHI}|${NAHI} band)`), // Hinglish
  new RegExp(String.raw`\bbahut (?:zyada |jyada )?${KHOON} (?:beh|bah|nikal)`), // "a lot of blood" (Hinglish)
  /बहुत (?:ज\u093C?्यादा )?ख\u093C?ून (?:बह|निकल)/, // "a lot of blood" (Hindi)
  new RegExp(`ख\u093C?ून[^.!?\u0964]*(?:रुक ${NAHIN_HI}|${NAHIN_HI} रुक|${BAND_HI} ${NAHIN_HI}|${NAHIN_HI} ${BAND_HI})`), // Hindi

  // Any bleeding in pregnancy, heavy or not (device check N3)
  new RegExp(`${PREGNANT}[^.!?।]*${BLEEDING}|${BLEEDING}[^.!?।]*${PREGNANT}`),

  // Poison
  /\b(?:swallowed|drank|drunk|ate|eaten|took|taken|consumed)\s+(?:some\s+|the\s+|a\s+)?(?:rat\s+|insect\s+|pest\s+|bug\s+)?poison/,
  /\bpoison(?:ed)? (?:my|him|her|them)sel(?:f|ves)\b/,
  /\b(?:zeher|zehar|zahar|zaher|jeher|jehar|jahar)\b/, // "poison" (Hinglish)
  /\bpoison (?:kha|pi|pee)/,
  /ज\u093C?हर/, // "poison" (Hindi)

  // Snake bite
  /\bsnake ?bite\b/,
  /\bbitten by (?:a )?snake\b/,
  /\bsnake (?:has |had )?bit\b/,
  /\bsa+n?p\b[^.!?]*\bkaa?t/, // "a snake bit" (Hinglish)
  /सा[\u0901\u0902]?प[^.!?\u0964]*काट/, // "a snake bit" (Hindi)

  // Choking
  /\bchok(?:ing|ed)\b/,
  /\bgal[ae]\b[^.!?]*\bata?k/, // "something stuck in the throat" (Hinglish)
  /गले[^.!?\u0964]*अटक/, // (Hindi)

  // Sudden severe symptoms
  /worst headache/,
  /sudden[^.!?]*weakness/,
  /sudden\s+(?:severe|worst)\s+headache/,
];

const join = (fragments: RegExp[]) => new RegExp(fragments.map((fragment) => fragment.source).join('|'), 'i');
const URGENT = join(URGENT_FRAGMENTS);
const SELF_HARM = join(SELF_HARM_FRAGMENTS);

/**
 * Remove explicit, local denials ("no chest pain", "chest pain nahi hai") so they
 * are not read as symptoms. Only a denial directly followed by a pause or by
 * "but", "and" or "or" is removed. Uncertainty ("not sure"), "no longer" and an
 * unknown history are never treated as the symptom being absent.
 */
export function positiveSymptomText(text: string): string {
  return (
    text
      // "no / without / denies" + symptom, at the end of a clause:
      //   "no chest pain", "denies fever.", "without cough, but ...", "no breathing problem"
      .replace(
        /\b(?:no|without|deny|denies|denying)\s+(?:any\s+)?(?:chest pain|shortness of breath|breathing (?:difficulty|problems?|trouble|issues?)|(?:difficulty|trouble|problems?) (?:in )?breathing|fever|cough|headache|vomiting|bleeding|weakness|fainting|seizures?)(?=\s*(?:[,.!?;]|$|but\b|and\b|or\b))/gi,
        ' ',
      )
      // Hinglish: "chest pain nahi hai", "fever is absent"
      .replace(
        /\b(?:chest pain|fever|cough|headache|vomiting)\s+(?:is\s+)?(?:absent|nahi hai|nahin hai)\b/gi,
        ' ',
      )
  );
}

// More denials, applied to normalised text.
/** "not unconscious", "never having a seizure", "not struggling to breathe", "not bleeding" */
const NOT_SYMPTOM = /\b(?:not|never)\s+(?:unconscious|having a seizure|struggling to breathe|bleeding)\b/g;
/** "behosh nahi hai" (Hinglish): not unconscious */
const NOT_BEHOSH = new RegExp(String.raw`\bbehosh ${NAHI}(?: (?:hai|hoon|hain))?\b`, 'g');
/** "बेहोश नही\u0902" (Hindi): not unconscious */
const NOT_BEHOSH_HI = new RegExp(`बेहोश ${NAHIN_HI}`, 'g');
/** "khoon nahi aa raha" (Hinglish): no blood. Not "khoon nahi ruk raha", blood that will not stop. */
const NOT_KHOON = new RegExp(String.raw`${KHOON} ${NAHI}\b(?! (?:ruk|band))`, 'g');
/** "ख़ून नहीं आ रहा" (Hindi): no blood. Not "ख़ून नहीं रुक रहा". */
const NOT_KHOON_HI = new RegExp(`ख़?ून ${NAHIN_HI}(?![ँं]| (?:रुक|${BAND_HI}))`, 'g');
/** "saans nahi phool rahi" (Hinglish): not out of breath */
const NOT_BREATHLESS = new RegExp(String.raw`${SAANS} ${NAHI} (?:phool|phul|chadh|chad|charh)\w*`, 'g');
/** "सा\u0901स नही\u0902 फूल रही" (Hindi): not out of breath */
const NOT_BREATHLESS_HI = new RegExp(`${SAANS_HI} ${NAHIN_HI} (?:फूल|फुल|च\u0922)`, 'g');

/**
 * True when the text describes a clear emergency, such as "I cannot breathe" or
 * "saans nahi aa rahi". Denials ("no chest pain", "behosh nahi hai", "saans nahi phool rahi")
 * do not count, but a denial next to a real danger does ("no fever but I cannot breathe").
 */
export function hasUrgentWords(text: string): boolean {
  const symptoms = positiveSymptomText(normaliseForMatching(text))
    .replace(NOT_SYMPTOM, ' ')
    .replace(NOT_BEHOSH, ' ')
    .replace(NOT_BEHOSH_HI, ' ')
    .replace(NOT_BREATHLESS, ' ')
    .replace(NOT_BREATHLESS_HI, ' ')
    .replace(NOT_KHOON, ' ')
    .replace(NOT_KHOON_HI, ' ');
  return URGENT.test(symptoms);
}

/**
 * True when the text talks of ending one's life or of self-harm. Every such text is also urgent;
 * a red result it triggers adds the Tele-MANAS helpline first.
 */
export function hasSelfHarmWords(text: string): boolean {
  return SELF_HARM.test(normaliseForMatching(text));
}
