// care-chat: the Sukoon AI care chat. Checks the caller, asks Google Gemini for the next turn and
// returns it after the shared safety filters. Deno runtime; the logic lives in ../_shared/careChat.ts.
//
// Privacy: never log the request, the model text or any key. Only short status reasons are logged.
import {
  answeredCount,
  geminiBody,
  needsMoreQuestions,
  parseModelTurn,
  parseRawModelTurn,
  validateRequest,
} from '../_shared/careChat.ts';
import type { ChatLang, ModelTurn } from '../_shared/careChat.ts';

const MAX_BODY_BYTES = 200000;
const AUTH_TIMEOUT_MS = 5000;
const GEMINI_TIMEOUT_MS = 15000; // at most two calls, so the worst case stays well inside the platform limit
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const EARLY_FINISH_NUDGE = 'Please do not give a result yet. Ask the next most useful question.';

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

// The model's text from a generateContent response, or null for a block or an empty answer.
function extractText(data: any): string | null {
  if (data?.promptFeedback?.blockReason) return null;
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return null;
  const text = parts.map((p: any) => p?.text ?? '').join('');
  return text.length > 0 ? text : null;
}

// The model's text, or a failure. `retryable` is true when asking again may help (429, 5xx, timeout
// or network error, empty or blocked answer) and false for a request the model will keep refusing.
type GeminiResult = { text: string } | { retryable: boolean };

// One Gemini call. Only a short reason is logged on failure.
async function askGemini(apiKey: string, body: object): Promise<GeminiResult> {
  const model = (Deno.env.get('GEMINI_MODEL') ?? '').trim() || DEFAULT_MODEL;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });
    if (!res.ok) {
      await res.body?.cancel();
      console.error(`gemini ${res.status}`);
      return { retryable: res.status === 429 || res.status >= 500 };
    }
    const text = extractText(await res.json());
    if (text === null) {
      console.error('gemini empty or blocked');
      return { retryable: true };
    }
    return { text };
  } catch {
    console.error('gemini request failed');
    return { retryable: true };
  }
}

// Asks Gemini for the next turn. A failed, unusable or too-early answer gets one more try; when a
// too-early finish cannot be improved, the held-back "ask one more question" turn is still returned.
async function nextTurn(
  apiKey: string,
  body: { contents: unknown[] },
  answered: number,
  lang: ChatLang,
): Promise<ModelTurn | null> {
  const first = await askGemini(apiKey, body);
  if (!('text' in first) && !first.retryable) return null;

  const firstText = 'text' in first ? first.text : null;
  const raw = firstText === null ? null : parseRawModelTurn(firstText);
  if (firstText !== null && raw !== null && !needsMoreQuestions(raw, answered)) {
    return parseModelTurn(firstText, answered, lang);
  }

  const firstWasEarly = firstText !== null && raw !== null;
  const retryBody = firstWasEarly
    ? { ...body, contents: [...body.contents, { role: 'user', parts: [{ text: EARLY_FINISH_NUDGE }] }] }
    : body;
  const second = await askGemini(apiKey, retryBody);
  const turn = 'text' in second ? parseModelTurn(second.text, answered, lang) : null;
  if (turn === null && firstWasEarly) return parseModelTurn(firstText, answered, lang);
  return turn;
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method !== 'POST') return json(405, { error: 'method not allowed' });
  try {
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
      return json(413, { error: 'request too large' });
    }
    if (!(await isSignedIn(request.headers.get('Authorization')))) return json(401, { error: 'not signed in' });

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) return json(503, { error: 'not configured' });

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return json(400, { error: 'The body must be valid JSON.' });
    }
    const req = validateRequest(payload);
    if (typeof req === 'string') return json(400, { error: req });

    const body = geminiBody(req) as { contents: unknown[] };
    const turn = await nextTurn(apiKey, body, answeredCount(req.transcript), req.lang);
    if (turn === null) return json(502, { error: 'model unavailable' });
    return json(200, { turn });
  } catch {
    console.error('unexpected error');
    return json(502, { error: 'model unavailable' });
  }
});
