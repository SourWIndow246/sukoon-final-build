// Which Gemini models to ask, and in what order. Google's free tier often answers "busy" (503) or
// "too many requests" (429) when a model is overloaded; another model usually has room, so a busy
// answer moves on to the next model straight away. A call that ran out of time does not: that time
// is already spent, and the phone is waiting.
// Loaded by the Deno functions and by Jest, so it has NO imports and uses no Deno APIs.

/** The main model, unless the GEMINI_MODEL setting names another. */
export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
/** Asked in this order when the one before is busy, unless GEMINI_FALLBACK_MODELS says otherwise. */
export const DEFAULT_FALLBACK_MODELS: readonly string[] = ['gemini-3.1-flash-lite', 'gemini-3.6-flash'];

/**
 * What one model call gives back: its text, or a failure. `retryable` says asking again later could
 * help; `busy` says Google answered that the model is overloaded or rate limited, so another model
 * may answer now.
 */
export type ModelReply = { text: string } | { retryable: boolean; busy?: boolean };

/** The models to ask, in order: the main one, then the fallbacks ("none" turns them off). */
export function geminiModels(main: string | undefined, fallbacks: string | undefined): string[] {
  const first = main?.trim() || DEFAULT_MODEL;
  const setting = fallbacks?.trim() ?? '';
  const rest =
    setting === ''
      ? [...DEFAULT_FALLBACK_MODELS]
      : setting.toLowerCase() === 'none'
        ? []
        : setting.split(',').map((model) => model.trim()).filter((model) => model !== '');
  return [...new Set([first, ...rest])];
}

/** An HTTP status from Gemini that means the model is overloaded or rate limited right now. */
export function isBusyStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

/**
 * Ask the models in order until one answers. Moves on only when a model was busy. The failure given
 * back is retryable when any model said it could be asked again. A model is a name, or anything
 * else `call` understands (the functions pass a provider and a name).
 */
export async function askModels<M = string>(
  call: (model: M, body: object, timeoutMs?: number) => Promise<ModelReply>,
  models: readonly M[],
  body: object,
  timeoutMs?: number,
): Promise<{ text: string } | { retryable: boolean }> {
  let retryable = false;
  for (const model of models) {
    const reply = await call(model, body, timeoutMs);
    if ('text' in reply) return { text: reply.text };
    retryable = retryable || reply.retryable;
    if (!reply.busy) break;
  }
  return { retryable };
}
