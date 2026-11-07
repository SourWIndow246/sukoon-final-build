// The smart chat's daily-limit error, on its own so the chat can recognise it without loading the
// network client (tests replace that client wholesale). Prescription reading shares the same limit.

import { DAILY_LIMIT_ERROR } from '../../supabase/functions/_shared/careChat';

/** The account has used today's smart-chat replies; the chat offers the practice chat instead. */
export class AiLimitError extends Error {
  constructor() {
    super("The smart chat has reached today's limit.");
    this.name = 'AiLimitError';
  }
}

export function isAiLimitError(error: unknown): error is AiLimitError {
  return error instanceof AiLimitError;
}

type ResponseLike = { status: number; clone: () => { json: () => Promise<unknown> } };

/** A response by its shape: on the phone it is expo/fetch's FetchResponse, which is not a `Response`. */
function isResponseLike(value: unknown): value is ResponseLike {
  const v = value as Partial<ResponseLike> | null;
  return typeof v?.status === 'number' && typeof v.clone === 'function';
}

/** True when a failed call was care-chat's own 429 for the daily limit, not any other refusal. */
export async function isDailyLimit(error: unknown): Promise<boolean> {
  const context = (error as { context?: unknown } | null)?.context;
  if (!isResponseLike(context) || context.status !== 429) return false;
  try {
    const body = (await context.clone().json()) as { error?: unknown } | null;
    return body?.error === DAILY_LIMIT_ERROR;
  } catch {
    return false;
  }
}
