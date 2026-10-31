// The app's one way to reach the deployed `care-chat` Edge Function. Every failure is an `Error`,
// and no error or log ever carries the request (which holds health details) or the response.

import type { ChatRequest, ModelTurn } from '../../supabase/functions/_shared/careChat';
import { getSupabase } from '../auth/supabase';

/**
 * How long to wait for one reply. The function's own worst case is about 35 s (a model call, then
 * one retry), so this lets it finish and still fails in under a minute.
 */
export const CARE_CHAT_TIMEOUT_MS = 40_000;

const FAILED = 'The AI chat could not be reached.';

async function call(req: ChatRequest): Promise<ModelTurn> {
  const client = getSupabase();
  if (!client) throw new Error(FAILED);

  const { data: auth } = await client.auth.getSession();
  if (!auth?.session) throw new Error(FAILED);

  const { data, error } = await client.functions.invoke('care-chat', { body: req });
  const turn = (data as { turn?: unknown } | null)?.turn;
  if (error || typeof turn !== 'object' || turn === null) throw new Error(FAILED);
  return turn as ModelTurn;
}

/** Sends one chat request and returns the model's turn. Throws an `Error` on any failure. */
export async function sendCareChat(req: ChatRequest): Promise<ModelTurn> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(FAILED)), CARE_CHAT_TIMEOUT_MS);
  });
  try {
    return await Promise.race([call(req), timeout]);
  } catch {
    // One plain message for every failure: a library error may quote the request or the reply.
    throw new Error(FAILED);
  } finally {
    clearTimeout(timer);
  }
}
