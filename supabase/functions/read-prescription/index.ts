// read-prescription: reads the doctor, the date and the medicine names from a prescription photo
// with Google Gemini. Deno runtime; the request checks, the prompt and the clean-up of the answer
// live in ../_shared/readPrescription.ts and are tested there.
//
// Privacy: the photo is passed to Gemini and nowhere else. Never log the photo, the model text or
// any key. Each read counts against the same daily limit as the smart chat.
import { MAX_RX_BYTES, parseRxReading, rxGeminiBody, validateRxRequest } from '../_shared/readPrescription.ts';

const MAX_BODY_BYTES = MAX_RX_BYTES + 10_000;
const AUTH_TIMEOUT_MS = 5000;
const GEMINI_TIMEOUT_MS = 20000;
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
// The same text care-chat sends, so the app tells the limit apart the same way.
const DAILY_LIMIT_ERROR = 'daily limit';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function publishableKey(): string | undefined {
  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}')?.default;
    if (typeof key === 'string' && key) return key;
  } catch {
    // Not valid JSON: fall back to the anon key below.
  }
  return Deno.env.get('SUPABASE_ANON_KEY') || undefined;
}

// True when Supabase accepts the caller's own Authorization header as a signed-in user.
async function isSignedIn(authorization: string | null): Promise<boolean> {
  if (!authorization || !/^Bearer\s+\S+/i.test(authorization)) return false;
  const url = Deno.env.get('SUPABASE_URL');
  const key = publishableKey();
  if (!url || !key) {
    console.error('auth config missing');
    return false;
  }
  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: { Authorization: authorization, apikey: key },
      signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
    });
    await res.body?.cancel();
    return res.status === 200;
  } catch {
    return false;
  }
}

// One read counted against today's limit (see care-chat): true, false, or null when the count
// could not be reached, which refuses the read.
async function withinDailyLimit(authorization: string): Promise<boolean | null> {
  const url = Deno.env.get('SUPABASE_URL');
  const key = publishableKey();
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/use_ai_reply`, {
      method: 'POST',
      headers: { Authorization: authorization, apikey: key, 'content-type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
    });
    if (!res.ok) {
      await res.body?.cancel();
      console.error(`usage ${res.status}`);
      return null;
    }
    const allowed = await res.json();
    return typeof allowed === 'boolean' ? allowed : null;
  } catch {
    console.error('usage request failed');
    return null;
  }
}

function extractText(data: any): string | null {
  if (data?.promptFeedback?.blockReason) return null;
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return null;
  const text = parts.map((p: any) => p?.text ?? '').join('');
  return text.length > 0 ? text : null;
}

/** Today in India as YYYY-MM-DD, so a prescription dated today is never "in the future". */
function todayInIndia(): string {
  return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method !== 'POST') return json(405, { error: 'method not allowed' });
  try {
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
      return json(413, { error: 'request too large' });
    }
    const authorization = request.headers.get('Authorization');
    if (!(await isSignedIn(authorization))) return json(401, { error: 'not signed in' });

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) return json(503, { error: 'not configured' });

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return json(400, { error: 'The body must be valid JSON.' });
    }
    const req = validateRxRequest(payload);
    if (typeof req === 'string') return json(400, { error: req });

    const allowed = await withinDailyLimit(authorization as string);
    if (allowed === null) return json(502, { error: 'model unavailable' });
    if (!allowed) return json(429, { error: DAILY_LIMIT_ERROR });

    const model = (Deno.env.get('GEMINI_MODEL') ?? '').trim() || DEFAULT_MODEL;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(rxGeminiBody(req)),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });
    if (!res.ok) {
      await res.body?.cancel();
      console.error(`gemini ${res.status}`);
      return json(502, { error: 'model unavailable' });
    }
    const text = extractText(await res.json());
    const reading = text === null ? null : parseRxReading(text, todayInIndia());
    if (reading === null) {
      console.error('gemini answer unusable');
      return json(502, { error: 'model unavailable' });
    }
    return json(200, { reading });
  } catch {
    console.error('unexpected error');
    return json(502, { error: 'model unavailable' });
  }
});
