// The app's one way to reach the deployed `care-chat` Edge Function. Every failure is an `Error`,
// and no error or log ever carries the request (which holds health details) or the response.

import type { ChatRequest, ModelTurn } from '../../supabase/functions/_shared/careChat';
import { DAILY_LIMIT_ERROR } from '../../supabase/functions/_shared/careChat';
import { getSupabase, readCachedUserId } from '../auth/supabase';
import { AiLimitError, isAiLimitError } from './aiLimit';

export { AiLimitError, isAiLimitError };

/**
 * How long to wait for one reply. The function's own worst case is about 35 s (a model call, then
 * one retry), so this lets it finish and still fails in under a minute.
 */
export const CARE_CHAT_TIMEOUT_MS = 40_000;

/**
 * How long the sign-in step may take inside that budget. Supabase's getSession() renews an expired
 * token first, and with no signal that keeps retrying for about half a minute, so offline the person
 * would wait that long to be told. Five seconds is plenty for a renewal that can happen at all.
 */
export const SESSION_TIMEOUT_MS = 5_000;

const FAILED = 'The AI chat could not be reached.';

type ResponseLike = { status: number; clone: () => { json: () => Promise<unknown> } };

/** A response by its shape: on the phone it is expo/fetch's FetchResponse, which is not a `Response`. */
function isResponseLike(value: unknown): value is ResponseLike {
  const v = value as Partial<ResponseLike> | null;
  return typeof v?.status === 'number' && typeof v.clone === 'function';
}

/** True when a failed call was care-chat's own 429 for the daily limit, not any other refusal. */
async function isDailyLimit(error: unknown): Promise<boolean> {
  const context = (error as { context?: unknown } | null)?.context;
  if (!isResponseLike(context) || context.status !== 429) return false;
  try {
    const body = (await context.clone().json()) as { error?: unknown } | null;
    return body?.error === DAILY_LIMIT_ERROR;
  } catch {
    return false;
  }
}

/** Rejects if `work` has not finished after `ms`; the timer is always cleared. */
async function within<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(FAILED)), ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

async function call(req: ChatRequest): Promise<ModelTurn> {
  const client = getSupabase();
  if (!client) throw new Error(FAILED);

  // Is anyone signed in? Answered from storage, with no network, so it is instant offline too.
  if ((await readCachedUserId()) === null) throw new Error(FAILED);

  // Make sure the saved token is fresh before the call, but never wait long for it.
  const { data: auth } = await within(client.auth.getSession(), SESSION_TIMEOUT_MS);
  if (!auth?.session) throw new Error(FAILED);

  const { data, error } = await client.functions.invoke('care-chat', { body: req });
  if (error && (await isDailyLimit(error))) throw new AiLimitError();
  const turn = (data as { turn?: unknown } | null)?.turn;
  if (error || typeof turn !== 'object' || turn === null) throw new Error(FAILED);
  return turn as ModelTurn;
}

/** Sends one chat request and returns the model's turn. Throws an `Error` on any failure. */
export async function sendCareChat(req: ChatRequest): Promise<ModelTurn> {
  try {
    return await within(call(req), CARE_CHAT_TIMEOUT_MS);
  } catch (error) {
    if (isAiLimitError(error)) throw error;
    // One plain message for every other failure: a library error may quote the request or the reply.
    throw new Error(FAILED);
  }
}
