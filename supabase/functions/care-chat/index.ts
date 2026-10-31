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

const GEMINI_TIMEOUT_MS = 20000;
const AUTH_TIMEOUT_MS = 10000;
const EARLY_FINISH_NUDGE = 'Please do not give a result yet. Ask the next most useful question.';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

// True when Supabase accepts the caller's own Authorization header as a signed-in user.
async function isSignedIn(authorization: string | null): Promise<boolean> {
  if (!authorization || !/^Bearer\s+\S+/i.test(authorization)) return false;
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const key =
      JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !key) return false;
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: { Authorization: authorization, apikey: key },
      signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
    });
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

// One Gemini call. Returns the model's text, or null on any failure (only a short reason is logged).
async function askGemini(apiKey: string, body: object): Promise<string | null> {
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error(`gemini ${res.status}`);
      return null;
    }
    const text = extractText(await res.json());
    if (text === null) console.error('gemini empty or blocked');
    return text;
  } catch {
    console.error('gemini request failed');
    return null;
  }
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method !== 'POST') return json(405, { error: 'method not allowed' });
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

  const answered = answeredCount(req.transcript);
  const body = geminiBody(req) as { contents: unknown[] };

  // Ask once. If the answer is unusable, or the model finished green/yellow too early, ask once more.
  let text = await askGemini(apiKey, body);
  const raw = text === null ? null : parseRawModelTurn(text);
  if (raw === null || needsMoreQuestions(raw, answered)) {
    const retryBody =
      raw === null ? body : { ...body, contents: [...body.contents, { role: 'user', parts: [{ text: EARLY_FINISH_NUDGE }] }] };
    text = await askGemini(apiKey, retryBody);
  }

  const turn = text === null ? null : parseModelTurn(text, answered, req.lang);
  if (turn === null) return json(502, { error: 'model unavailable' });
  return json(200, { turn });
});
