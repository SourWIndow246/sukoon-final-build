// Groq, asked before Gemini. Both are free tiers that can be busy, and they are separate services, so
// when one cannot answer the other usually can. Groq's terms say it does not train on what is sent.
// The functions build one request (Gemini's shape, as before); this turns it into Groq's
// OpenAI-style chat request and turns Groq's answer back into plain text.
// Loaded by the Deno functions and by Jest, so it has NO imports and uses no Deno APIs.

/** Groq's production model for the chat; strict JSON replies (console.groq.com/docs/models). */
export const DEFAULT_GROQ_CHAT_MODEL = 'openai/gpt-oss-120b';
/** Groq's model that reads photos, for prescriptions. A preview model: Gemini follows if it goes. */
export const DEFAULT_GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';

export type Provider = 'groq' | 'gemini';
export type ModelTarget = { provider: Provider; model: string };

/** The Groq model to ask: the setting, else `fallback`; "none" turns Groq off. */
export function groqModel(setting: string | undefined, fallback: string): string | null {
  const value = setting?.trim() ?? '';
  if (value === '') return fallback;
  return value.toLowerCase() === 'none' ? null : value;
}

/** The models to ask, in order: Groq's when it has one, then Gemini's. */
export function modelTargets(groq: string | null, gemini: readonly string[]): ModelTarget[] {
  const targets: ModelTarget[] = groq === null ? [] : [{ provider: 'groq', model: groq }];
  return [...targets, ...gemini.map((model): ModelTarget => ({ provider: 'gemini', model }))];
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

// Groq's short error code ("json_validate_failed" and the like) and, when Groq turned an answer
// down for its shape, that answer. The message is never kept: it can quote what the model wrote.
async function errorOf(res: Response): Promise<{ code: string; rejected: string | null }> {
  try {
    const error = (await res.json())?.error;
    const code = typeof error?.code === 'string' && /^[a-z_]{1,40}$/.test(error.code) ? error.code : '';
    const rejected = typeof error?.failed_generation === 'string' ? error.failed_generation : null;
    return { code, rejected };
  } catch {
    return { code: '', rejected: null };
  }
}

// A turned-down answer that is still a JSON object, as text without its null fields; else null.
function usableRejected(rejected: string | null): string | null {
  if (rejected === null) return null;
  try {
    const value = JSON.parse(rejected);
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? JSON.stringify(withoutNulls(value))
      : null;
  } catch {
    return null;
  }
}

/**
 * One call to one Groq model with a Gemini-shaped request. Only the model, the status and Groq's
 * error code are logged. Anything but a timeout moves on to the next model: a timeout has already
 * used the time the phone waits.
 */
export async function askGroq(
  apiKey: string,
  model: string,
  gemini: object,
  timeoutMs: number,
): Promise<{ text: string } | { retryable: boolean; busy?: boolean }> {
  try {
    const res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(groqBody(gemini, model)),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const { code, rejected } = await errorOf(res);
      // Groq's shape check can turn down an answer the usual checks would accept (an extra field,
      // say). It is JSON from the model all the same, so it goes through those checks like any other.
      const kept = code === 'json_validate_failed' ? usableRejected(rejected) : null;
      if (kept !== null) {
        console.log(`groq ${model} ok (shape not checked by Groq)`);
        return { text: kept };
      }
      console.error(`groq ${model} ${res.status}${code ? ` ${code}` : ''}`);
      return groqHttpFailure(res.status);
    }
    const text = groqText(await res.json());
    if (text === null) {
      console.error(`groq ${model} empty`);
      return { retryable: true, busy: true };
    }
    // Which service answered, and nothing else, so the logs show whether Groq is carrying the load.
    console.log(`groq ${model} ok`);
    return { text };
  } catch (error) {
    const timedOut = (error as { name?: string } | null)?.name === 'TimeoutError';
    console.error(`groq ${model} ${timedOut ? 'timed out' : 'request failed'}`);
    return timedOut ? { retryable: true } : { retryable: true, busy: true };
  }
}
