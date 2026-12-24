// Groq, asked before Gemini. Both are free tiers that can be busy, and they are separate services, so
// when one cannot answer the other usually can. Groq's terms say it does not train on what is sent.
// The functions build one request (Gemini's shape, as before); this turns it into Groq's
// OpenAI-style chat request and turns Groq's answer back into plain text.
// Loaded by the Deno functions and by Jest, so it has NO imports and uses no Deno APIs.

/** Groq's production model for the chat; strict JSON replies (console.groq.com/docs/models). */
export const DEFAULT_GROQ_CHAT_MODEL = 'openai/gpt-oss-120b';
/**
 * Asked when the chat model is busy or has used its free limit. Each Groq model has its own free
 * limit, so this one roughly doubles the free chat, from a service whose terms say it does not train
 * on what is sent. It only stands in for the big model; it is never chosen first.
 */
export const DEFAULT_GROQ_CHAT_FALLBACK_MODELS: readonly string[] = ['openai/gpt-oss-20b'];
/** Groq's model that reads photos, for prescriptions. A preview model: Gemini follows if it goes. */
export const DEFAULT_GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';
/** Groq has no second model that reads photos. */
export const DEFAULT_GROQ_VISION_FALLBACK_MODELS: readonly string[] = [];

export type Provider = 'groq' | 'gemini';
export type ModelTarget = { provider: Provider; model: string };

/**
 * The Groq models to ask, in order: the main one (the setting, else `defaultMain`), then the
 * fallbacks (a comma list, else `defaultFallbacks`; "none" turns them off). "none" as the main model
 * turns Groq off altogether.
 */
export function groqModels(
  main: string | undefined,
  fallbacks: string | undefined,
  defaultMain: string,
  defaultFallbacks: readonly string[],
): string[] {
  const first = main?.trim() || defaultMain;
  if (first.toLowerCase() === 'none') return [];
  const setting = fallbacks?.trim() ?? '';
  const rest =
    setting === ''
      ? [...defaultFallbacks]
      : setting.toLowerCase() === 'none'
        ? []
        : setting.split(',').map((model) => model.trim()).filter((model) => model !== '');
  return [...new Set([first, ...rest])];
}

/** The models to ask, in order: Groq's, then Gemini's. */
export function modelTargets(groq: readonly string[], gemini: readonly string[]): ModelTarget[] {
  return [
    ...groq.map((model): ModelTarget => ({ provider: 'groq', model })),
    ...gemini.map((model): ModelTarget => ({ provider: 'gemini', model })),
  ];
}

/**
 * Gemini's response schema as a strict JSON schema. Strict mode wants every field listed as
 * required and no others allowed, so a field Gemini may leave out becomes one that can be null.
 */
export function toJsonSchema(schema: any): object {
  const type = typeof schema?.type === 'string' ? schema.type.toLowerCase() : undefined;
  const out: Record<string, unknown> = {};
  if (type) out.type = type;
  if (Array.isArray(schema?.enum)) out.enum = [...schema.enum];
  if (type === 'array' && schema.items) out.items = toJsonSchema(schema.items);
  if (type === 'object') {
    const required: string[] = Array.isArray(schema.required) ? schema.required : [];
    const properties: Record<string, unknown> = {};
    for (const [name, field] of Object.entries(schema.properties ?? {})) {
      const converted = toJsonSchema(field);
      properties[name] = required.includes(name) ? converted : { anyOf: [converted, { type: 'null' }] };
    }
    out.properties = properties;
    out.required = Object.keys(properties);
    out.additionalProperties = false;
  }
  return out;
}

// One Gemini part as Groq message content: text, or a photo as a data URL.
function contentPart(part: any): object | null {
  if (typeof part?.text === 'string') return { type: 'text', text: part.text };
  const inline = part?.inlineData;
  if (typeof inline?.mimeType === 'string' && typeof inline?.data === 'string') {
    return { type: 'image_url', image_url: { url: `data:${inline.mimeType};base64,${inline.data}` } };
  }
  return null;
}

// One Gemini turn as a Groq message. Text alone stays a plain string.
function message(turn: any): object {
  const role = turn?.role === 'model' ? 'assistant' : 'user';
  const parts = (Array.isArray(turn?.parts) ? turn.parts : []).map(contentPart).filter((p: object | null) => p !== null);
  const textOnly = parts.every((p: any) => p.type === 'text');
  return { role, content: textOnly ? parts.map((p: any) => p.text).join('') : parts };
}

/** The Groq chat request for the same Gemini request: instruction, turns, temperature, reply shape. */
export function groqBody(gemini: any, model: string): object {
  const system = (gemini?.systemInstruction?.parts ?? []).map((p: any) => p?.text ?? '').join('');
  const config = gemini?.generationConfig ?? {};
  const body: Record<string, unknown> = {
    model,
    messages: [{ role: 'system', content: system }, ...(gemini?.contents ?? []).map(message)],
  };
  const gptOss = model.startsWith('openai/gpt-oss');
  // No reply cap (max_completion_tokens): by reports from other users (Groq's docs do not say), Groq
  // counts a cap in full against the minute's free tokens as soon as a request arrives, so a cap
  // would cut how many replies fit in a minute. The time limit on each call bounds how long a runaway
  // answer can run (not the tokens it uses).
  if (typeof config.temperature === 'number') body.temperature = config.temperature;
  // Groq holds the reply to the exact shape only on GPT-OSS; other models get plain JSON mode (the
  // instruction names every field) and the usual checks judge the shape.
  if (config.responseSchema) {
    body.response_format = gptOss
      ? { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema: toJsonSchema(config.responseSchema) } }
      : { type: 'json_object' };
  }
  // The GPT-OSS models think before they answer; a short think keeps the reply quick.
  if (gptOss) body.reasoning_effort = 'low';
  return body;
}

// The same value with every null field taken out, as Gemini would have left them out.
function withoutNulls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutNulls);
  if (value === null || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(value)) if (field !== null) out[key] = withoutNulls(field);
  return out;
}

/** The answer's text from a Groq chat response, or null when there is none. */
export function groqText(data: any): string | null {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || content.trim() === '') return null;
  try {
    return JSON.stringify(withoutNulls(JSON.parse(content)));
  } catch {
    return content;
  }
}

/**
 * What an HTTP error from Groq means. Always move on to the next model (a Gemini one, which is a
 * separate service); asking again later helps only when Groq was busy or rate limited.
 */
export function groqHttpFailure(status: number): { retryable: boolean; busy: true } {
  return { retryable: status === 429 || status >= 500, busy: true };
}

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

// A whole number of zero or more, else null. Only such numbers reach the logs.
function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

// A header that holds only digits, as a number, else null.
function headerCount(headers: { get(name: string): string | null } | null | undefined, name: string): number | null {
  const value = headers?.get(name)?.trim() ?? '';
  return /^\d{1,12}$/.test(value) ? Number(value) : null;
}

/**
 * One Groq answer's token counts and what is left of the free limit, as " in=… cached=… out=…" for
 * its log line: the input, the part of it Groq served from its cache (which does not count against
 * the free limit), the reply, and its thinking when given. Only whole numbers are written, so
 * nothing from the chat can reach the logs.
 */
export function usageNote(data: any, headers?: { get(name: string): string | null } | null): string {
  const usage = data?.usage;
  const parts: [string, number | null][] = [
    ['in', count(usage?.prompt_tokens)],
    ['cached', count(usage?.prompt_tokens_details?.cached_tokens)],
    ['out', count(usage?.completion_tokens)],
    ['reasoning', count(usage?.completion_tokens_details?.reasoning_tokens)],
    // Groq's headers count requests a day and tokens a minute (console.groq.com/docs/rate-limits).
    ['requests_left_today', headerCount(headers, 'x-ratelimit-remaining-requests')],
    ['tokens_left_this_minute', headerCount(headers, 'x-ratelimit-remaining-tokens')],
  ];
  return parts
    .filter((part): part is [string, number] => part[1] !== null)
    .map(([name, value]) => ` ${name}=${value}`)
    .join('');
}

// For a 429: Groq's short error type, which says what kind of limit ran out, and how many seconds
// Groq says to wait. A wait of more than a minute means a day's limit is used up, not a minute's.
function limitNote(type: string, headers: { get(name: string): string | null }): string {
  const wait = headers.get('retry-after')?.trim() ?? '';
  return `${type ? ` limit=${type}` : ''}${/^\d{1,7}(?:\.\d{1,3})?$/.test(wait) ? ` retry_after=${wait}s` : ''}`;
}

// Groq's short error code ("json_validate_failed" and the like), its short error type and, when Groq
// turned an answer down for its shape, that answer. The message is never kept: it can quote what the
// model wrote.
async function errorOf(res: Response): Promise<{ code: string; type: string; rejected: string | null }> {
  try {
    const error = (await res.json())?.error;
    const code = typeof error?.code === 'string' && /^[a-z_]{1,40}$/.test(error.code) ? error.code : '';
    const type = typeof error?.type === 'string' && /^[a-z_]{1,40}$/.test(error.type) ? error.type : '';
    const rejected = typeof error?.failed_generation === 'string' ? error.failed_generation : null;
    return { code, type, rejected };
  } catch {
    return { code: '', type: '', rejected: null };
  }
}

// The JSON object in a text, or null. The text may hold more than the object, such as a code fence.
function objectIn(text: string): Record<string, unknown> | null {
  for (const candidate of [text, text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)]) {
    try {
      const value = JSON.parse(candidate);
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) return value;
    } catch {
      // Not JSON as it stands: try the part between the outer brackets, then give up.
    }
  }
  return null;
}

// A turned-down answer that still holds a JSON object, as text without its null fields; else null.
// The model sometimes hands its answer to a tool that does not exist ({"name":…,"arguments":{…}});
// the answer is then in the arguments.
function usableRejected(rejected: string | null): string | null {
  let value = rejected === null ? null : objectIn(rejected);
  if (value !== null && 'name' in value && 'arguments' in value) {
    const inner = value.arguments;
    value = typeof inner === 'string' ? objectIn(inner) : objectIn(JSON.stringify(inner) ?? '');
  }
  return value === null || Object.keys(value).length === 0 ? null : JSON.stringify(withoutNulls(value));
}

/**
 * Groq's codes for an answer the model wrote badly: not the agreed shape, or handed to a tool. The
 * request was fine, and asked again the same model usually writes it properly.
 */
const BADLY_WRITTEN: readonly string[] = ['json_validate_failed', 'tool_use_failed'];
/** Too little time left for a second try to be worth starting. */
const MIN_RETRY_MS = 2000;

type GroqReply = { text: string } | { retryable: boolean; busy?: boolean };

/**
 * One Groq model's answer to a Gemini-shaped request. A badly written answer is asked for once more
 * at once, inside the same time limit; if that fails too, the next model is asked.
 */
export async function askGroq(apiKey: string, model: string, gemini: object, timeoutMs: number): Promise<GroqReply> {
  const deadline = Date.now() + timeoutMs;
  const first = await callGroq(apiKey, model, gemini, timeoutMs);
  if (!('badlyWritten' in first)) return first;
  const left = deadline - Date.now();
  const second = left >= MIN_RETRY_MS ? await callGroq(apiKey, model, gemini, left) : first;
  return 'badlyWritten' in second ? { retryable: true, busy: true } : second;
}

/**
 * One call to one Groq model with a Gemini-shaped request. Only the model, the status, Groq's short
 * error code and type, its wait in seconds, and whole-number token and limit counts are logged:
 * never the answer, Groq's error message or anything the person wrote. Anything but a timeout or a
 * cut-off answer moves on to the next model: those two have already used the time the phone waits.
 */
async function callGroq(
  apiKey: string,
  model: string,
  gemini: object,
  timeoutMs: number,
): Promise<GroqReply | { badlyWritten: true }> {
  try {
    const res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(groqBody(gemini, model)),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const { code, type, rejected } = await errorOf(res);
      // Groq's shape check can turn down an answer the usual checks would accept (an extra field,
      // say). It is JSON from the model all the same, so it goes through those checks like any other.
      const badlyWritten = res.status === 400 && BADLY_WRITTEN.includes(code);
      const kept = badlyWritten ? usableRejected(rejected) : null;
      if (kept !== null) {
        console.log(`groq ${model} ok (shape not checked by Groq)`);
        return { text: kept };
      }
      const limit = res.status === 429 ? limitNote(type, res.headers) : '';
      console.error(`groq ${model} ${res.status}${code ? ` ${code}` : ''}${limit}`);
      return badlyWritten ? { badlyWritten: true } : groqHttpFailure(res.status);
    }
    const data = await res.json();
    const note = usageNote(data, res.headers);
    // An answer stopped at the model's length limit is half an answer, and a long one took the time
    // the phone waits, so it is never passed on and, like a timeout, no other model is asked now.
    if (data?.choices?.[0]?.finish_reason === 'length') {
      console.error(`groq ${model} cut off${note}`);
      return { retryable: true };
    }
    const text = groqText(data);
    if (text === null) {
      console.error(`groq ${model} empty${note}`);
      return { retryable: true, busy: true };
    }
    // Which model answered and its token counts, and nothing else, so the logs show whether Groq is
    // carrying the load and how much of the free limit each reply uses.
    console.log(`groq ${model} ok${note}`);
    return { text };
  } catch (error) {
    const timedOut = (error as { name?: string } | null)?.name === 'TimeoutError';
    console.error(`groq ${model} ${timedOut ? 'timed out' : 'request failed'}`);
    return timedOut ? { retryable: true } : { retryable: true, busy: true };
  }
}
