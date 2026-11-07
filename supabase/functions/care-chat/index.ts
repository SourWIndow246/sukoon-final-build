// care-chat: the Sukoon AI care chat. Checks the caller, asks Google Gemini for the next turn and
// returns it after the shared safety filters. Deno runtime; the logic, including the retry flow
// (nextTurn), lives in ../_shared/careChat.ts and is tested there.
//
// Privacy: never log the request, the model text or any key. Only short status reasons are logged.
import { DAILY_LIMIT_ERROR, answeredCount, geminiBody, nextTurn, validateRequest } from '../_shared/careChat.ts';
import type { AskResult } from '../_shared/careChat.ts';

const MAX_BODY_BYTES = 200000;
const AUTH_TIMEOUT_MS = 5000;
const GEMINI_TIMEOUT_MS = 15000; // at most two calls (an early red's second look is shorter), inside the phone's wait
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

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

// Counts one AI reply for the caller and says whether today's limit allows it: true or false, or
// null when the count could not be reached (the caller then gets no reply, so a broken count can
// never mean an unlimited one). The limit and the day live in SQL (use_ai_reply), and the caller's
// own token is used, so an account can only spend its own count.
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

// The model's text from a generateContent response, or null for a block or an empty answer.
function extractText(data: any): string | null {
  if (data?.promptFeedback?.blockReason) return null;
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return null;
  const text = parts.map((p: any) => p?.text ?? '').join('');
  return text.length > 0 ? text : null;
}

// One Gemini call. Only a short reason is logged on failure.
async function askGemini(apiKey: string, body: object, timeoutMs: number = GEMINI_TIMEOUT_MS): Promise<AskResult> {
  const model = (Deno.env.get('GEMINI_MODEL') ?? '').trim() || DEFAULT_MODEL;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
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
    const req = validateRequest(payload);
    if (typeof req === 'string') return json(400, { error: req });

    // Counted only for a request that would reach the model, so a malformed one costs nothing.
    const allowed = await withinDailyLimit(authorization as string);
    if (allowed === null) return json(502, { error: 'model unavailable' });
    if (!allowed) return json(429, { error: DAILY_LIMIT_ERROR });

    const body = geminiBody(req) as { contents: unknown[] };
    const turn = await nextTurn((b, options) => askGemini(apiKey, b, options?.timeoutMs), body, answeredCount(req.transcript), req.lang);
    if (turn === null) return json(502, { error: 'model unavailable' });
    return json(200, { turn });
  } catch {
    console.error('unexpected error');
    return json(502, { error: 'model unavailable' });
  }
});
