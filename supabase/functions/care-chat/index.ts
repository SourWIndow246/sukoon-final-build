// care-chat: the Sukoon AI care chat. Checks the caller, asks Groq (then Google Gemini when Groq
// cannot answer) for the next turn and returns it after the shared safety filters. Deno runtime;
// the logic, including the retry flow (nextTurn), lives in ../_shared/careChat.ts and is tested there.
//
// Privacy: never log the request, the model text or any key. Only short status reasons are logged.
import { CONTINUE_LINE, DAILY_LIMIT_ERROR, answeredCount, geminiBody, nextTurn, validateRequest } from '../_shared/careChat.ts';
import type { AskOptions, AskResult } from '../_shared/careChat.ts';
import { geminiKeyInUse, geminiModels, isBusyStatus, modelAsk, withinBudget } from '../_shared/gemini.ts';
import type { ModelReply } from '../_shared/gemini.ts';
import {
  DEFAULT_GROQ_CHAT_FALLBACK_MODELS,
  DEFAULT_GROQ_CHAT_MODEL,
  askGroq,
  groqModels,
  modelTargets,
} from '../_shared/groq.ts';
import type { ModelTarget } from '../_shared/groq.ts';
import { withoutIllnessGuesses } from '../_shared/illness.ts';
import { countedReply } from '../_shared/usage.ts';

const MAX_BODY_BYTES = 200000;
const AUTH_TIMEOUT_MS = 5000;
// How long one call to a model may take. Used for Groq too.
const GEMINI_TIMEOUT_MS = 15000;
// How long all the calls for one reply may take together, so that with the sign-in and usage checks
// the answer, or the news that there is none, still reaches the phone inside its 40 seconds.
const REPLY_BUDGET_MS = 25000;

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

// The caller's user id when Supabase accepts their own Authorization header as a signed-in user.
async function signedInUser(authorization: string | null): Promise<string | null> {
  if (!authorization || !/^Bearer\s+\S+/i.test(authorization)) return null;
  const url = Deno.env.get('SUPABASE_URL');
  const key = publishableKey();
  if (!url || !key) {
    console.error('auth config missing');
    return null;
  }
  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: { Authorization: authorization, apikey: key },
      signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
    });
    if (res.status !== 200) {
      await res.body?.cancel();
      return null;
    }
    const id = (await res.json())?.id;
    return typeof id === 'string' && id ? id : null;
  } catch {
    return null;
  }
}

// The project's secret key, for the one call the caller must not make themselves.
function secretKey(): string | undefined {
  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}')?.default;
    if (typeof key === 'string' && key) return key;
  } catch {
    // Not valid JSON: fall back to the service role key below.
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || undefined;
}

// Gives back the reply counted for `userId` today, when no answer came. Only this function can:
// refund_ai_reply() is granted to the service role alone. A failure leaves the try counted.
async function refundReply(userId: string): Promise<void> {
  const url = Deno.env.get('SUPABASE_URL');
  const key = secretKey();
  if (!url || !key) {
    console.error('refund config missing');
    return;
  }
  // A new secret key goes in apikey alone; an older service role key is a JWT and goes in both.
  const headers: Record<string, string> = { apikey: key, 'content-type': 'application/json' };
  if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/refund_ai_reply`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ p_user: userId }),
      signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
    });
    await res.body?.cancel();
    if (!res.ok) console.error(`refund ${res.status}`);
  } catch {
    console.error('refund request failed');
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

// One call to one Gemini model. Only the model's name and a short reason are logged on failure.
async function askGemini(apiKey: string, model: string, body: object, timeoutMs: number = GEMINI_TIMEOUT_MS): Promise<ModelReply> {
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      await res.body?.cancel();
      console.error(`gemini ${model} ${res.status}`);
      const busy = isBusyStatus(res.status);
      return { retryable: busy, busy };
    }
    const text = extractText(await res.json());
    if (text === null) {
      console.error(`gemini ${model} empty or blocked`);
      return { retryable: true };
    }
    return { text };
  } catch {
    console.error(`gemini ${model} request failed`);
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
    const userId = await signedInUser(authorization);
    if (userId === null) return json(401, { error: 'not signed in' });

    // Either key is enough; with both, Groq is asked first: its big model, then its small one when
    // the big one is busy or out of free replies, then Gemini.
    const geminiKey = geminiKeyInUse(Deno.env.get('GEMINI_ENABLED'), Deno.env.get('GEMINI_API_KEY'));
    const groqKey = Deno.env.get('GROQ_API_KEY') ?? '';
    const targets = modelTargets(
      groqKey
        ? groqModels(
            Deno.env.get('GROQ_MODEL'),
            Deno.env.get('GROQ_FALLBACK_MODELS'),
            DEFAULT_GROQ_CHAT_MODEL,
            DEFAULT_GROQ_CHAT_FALLBACK_MODELS,
          )
        : [],
      geminiKey ? geminiModels(Deno.env.get('GEMINI_MODEL'), Deno.env.get('GEMINI_FALLBACK_MODELS')) : [],
    );
    if (targets.length === 0) return json(503, { error: 'not configured' });
    const askTarget = (target: ModelTarget, b: object, timeoutMs: number): Promise<ModelReply> =>
      target.provider === 'groq'
        ? askGroq(groqKey, target.model, b, timeoutMs)
        : askGemini(geminiKey, target.model, b, timeoutMs);

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return json(400, { error: 'The body must be valid JSON.' });
    }
    const req = validateRequest(payload);
    if (typeof req === 'string') return json(400, { error: req });

    // Counted only for a request that would reach the model, so a malformed one costs nothing, and
    // given back when no answer came. The ask (shared and tested) lets the early-red second look go
    // to the model that gave the red alone. Any guess at what the illness is comes out last.
    const body = geminiBody(req) as { contents: unknown[] };
    const outcome = await countedReply(
      () => withinDailyLimit(authorization as string),
      async () => {
        const ask: (b: object, options?: AskOptions) => Promise<AskResult> = modelAsk(
          withinBudget(askTarget, REPLY_BUDGET_MS, GEMINI_TIMEOUT_MS),
          targets,
        );
        const turn = await nextTurn(ask, body, answeredCount(req.transcript), req.lang);
        const safe = turn && withoutIllnessGuesses(turn, req, CONTINUE_LINE[req.lang]);
        // Only that it happened is logged, never what was said.
        if (JSON.stringify(safe) !== JSON.stringify(turn)) console.log('illness guess taken out');
        return safe;
      },
      () => refundReply(userId),
    );
    if (outcome.kind === 'limit') return json(429, { error: DAILY_LIMIT_ERROR });
    if (outcome.kind === 'unavailable') return json(502, { error: 'model unavailable' });
    return json(200, { turn: outcome.value });
  } catch {
    console.error('unexpected error');
    return json(502, { error: 'model unavailable' });
  }
});
