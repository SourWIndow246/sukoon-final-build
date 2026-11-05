// The daily limit around one AI reply: count it first (so a broken count can never mean an
// unlimited one), ask the model, and give the try back when no answer came, so a busy Google does
// not use up the day's replies. Loaded by the Deno functions and by Jest: NO imports, no Deno APIs.

export type Counted<T> = { kind: 'ok'; value: T } | { kind: 'limit' } | { kind: 'unavailable' };

/**
 * `use` counts one reply and says whether today's limit allows it (null: the count was not reached).
 * `work` asks the model and gives null when there was no usable answer. `refund` gives the count back.
 */
export async function countedReply<T>(
  use: () => Promise<boolean | null>,
  work: () => Promise<T | null>,
  refund: () => Promise<void>,
): Promise<Counted<T>> {
  const allowed = await use();
  if (allowed === null) return { kind: 'unavailable' };
  if (!allowed) return { kind: 'limit' };
  let value: T | null = null;
  try {
    value = await work();
  } catch {
    value = null;
  }
  if (value !== null) return { kind: 'ok', value };
  try {
    await refund();
  } catch {
    // The try stays counted: the safe way round.
  }
  return { kind: 'unavailable' };
}
