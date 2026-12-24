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

/**
 * The Gemini key, only when GEMINI_ENABLED is "on"; empty otherwise, which means Gemini is not asked.
 * Google's free terms do not allow health data and the privacy policy names Groq alone, so a key left
 * in the settings is not enough. Turn it on only for a paid key, after updating the policy and consent.
 */
export function geminiKeyInUse(enabled: string | undefined, key: string | undefined): string {
  return enabled?.trim().toLowerCase() === 'on' ? (key ?? '') : '';
}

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
 * Ask the models in order until one answers, and say which one did (`by`, its place in the list).
 * Moves on only when a model was busy. With `only`, asks the model at that place alone (none when
 * no model has that place). The failure given back is retryable when any model said it could be
 * asked again. A model is a name, or anything else `call` understands (the functions pass a
 * provider and a name).
 */
export async function askModels<M = string>(
  call: (model: M, body: object, timeoutMs?: number) => Promise<ModelReply>,
  models: readonly M[],
  body: object,
  timeoutMs?: number,
  only?: number,
): Promise<{ text: string; by: number } | { retryable: boolean }> {
  let retryable = false;
  const first = only === undefined ? 0 : Math.max(only, 0);
  const last = only === undefined ? models.length - 1 : Math.min(only, models.length - 1);
  for (let by = first; by <= last; by++) {
    const reply = await call(models[by], body, timeoutMs);
    if ('text' in reply) return { text: reply.text, by };
    retryable = retryable || reply.retryable;
    if (!reply.busy) break;
  }
  return { retryable };
}

/**
 * The ask the chat hands to nextTurn: the models in order, or with `only` the one at that place,
 * each call within `timeoutMs`.
 */
export function modelAsk<M = string>(
  call: (model: M, body: object, timeoutMs?: number) => Promise<ModelReply>,
  models: readonly M[],
): (body: object, options?: { timeoutMs?: number; only?: number }) => Promise<{ text: string; by: number } | { retryable: boolean }> {
  return (body, options) => askModels(call, models, body, options?.timeoutMs, options?.only);
}

/** Too little time left for another call to be worth starting. */
const MIN_CALL_MS = 1500;

/**
 * The same call, held to one time limit for the whole reply, however many models and second tries it
 * takes. Each call gets its own limit or what is left, whichever is shorter; with next to nothing left
 * no call is made, so the phone hears "no answer" before it stops waiting.
 */
export function withinBudget<M>(
  call: (model: M, body: object, timeoutMs: number) => Promise<ModelReply>,
  budgetMs: number,
  callMs: number,
  now: () => number = Date.now,
): (model: M, body: object, timeoutMs?: number) => Promise<ModelReply> {
  const end = now() + budgetMs;
  return async (model, body, timeoutMs = callMs) => {
    const left = end - now();
    return left < MIN_CALL_MS ? { retryable: false } : call(model, body, Math.min(timeoutMs, left));
  };
}
