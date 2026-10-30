// Where Supabase keeps its signed-in session. SecureStore (backed by the Android Keystore)
// is the right place for it, but one value must stay around 2 KB and a session is bigger,
// so the session text is cut into pieces and each piece stored under its own key.

import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';

/**
 * Characters per piece. One UTF-16 unit takes at most 3 bytes in UTF-8, so a piece is at
 * most 1800 bytes, safely under the 2048-byte limit even for non-English text.
 */
const PIECE_LENGTH = 600;

/**
 * A value lives in one of two slots, "a" or "b". A write goes to the slot not in use and
 * then flips the note below to point at it, so a write that dies half-way (or an app
 * killed mid-write) leaves the old value whole.
 */
type Slot = 'a' | 'b';
type Pointer = { slot: Slot; count: number };

const metaKey = (key: string) => `${key}.meta`;
const pieceKey = (key: string, slot: Slot, index: number) => `${key}.${slot}${index}`;

/** Cut text into pieces, never between the two halves of an emoji-style surrogate pair. */
function split(value: string): string[] {
  const pieces: string[] = [];
  let start = 0;
  while (start < value.length) {
    let end = Math.min(start + PIECE_LENGTH, value.length);
    const lastUnit = value.charCodeAt(end - 1);
    if (end < value.length && lastUnit >= 0xd800 && lastUnit <= 0xdbff) end -= 1;
    pieces.push(value.slice(start, end));
    start = end;
  }
  return pieces;
}

async function readPointer(key: string): Promise<Pointer | null> {
  const note = await getItemAsync(metaKey(key));
  const match = note === null ? null : /^([ab])(\d+)$/.exec(note);
  return match ? { slot: match[1] as Slot, count: Number(match[2]) } : null;
}

async function deletePieces(key: string, { slot, count }: Pointer): Promise<void> {
  await Promise.all(Array.from({ length: count }, (_, i) => deleteItemAsync(pieceKey(key, slot, i))));
}

async function read(key: string): Promise<string | null> {
  const pointer = await readPointer(key);
  if (!pointer) return null;
  const pieces = await Promise.all(
    Array.from({ length: pointer.count }, (_, i) => getItemAsync(pieceKey(key, pointer.slot, i))),
  );
  // A missing piece means the value is damaged; reading it as absent beats returning half of it.
  return pieces.some((piece) => piece === null) ? null : pieces.join('');
}

async function write(key: string, value: string): Promise<void> {
  const previous = await readPointer(key);
  const slot: Slot = previous?.slot === 'a' ? 'b' : 'a';
  const pieces = split(value);
  const written: Pointer = { slot, count: pieces.length };

  try {
    await Promise.all(pieces.map((piece, i) => setItemAsync(pieceKey(key, slot, i), piece)));
    await setItemAsync(metaKey(key), `${slot}${pieces.length}`); // from here on, readers see the new value
  } catch (error) {
    await deletePieces(key, written).catch(() => undefined); // the old value is still the current one
    throw error;
  }
  if (previous) await deletePieces(key, previous).catch(() => undefined);
}

async function remove(key: string): Promise<void> {
  const pointer = await readPointer(key);
  await deleteItemAsync(metaKey(key));
  if (pointer) await deletePieces(key, pointer);
}

// Writes pick a slot by looking at the current one, so two overlapping calls would trample
// each other. Every call waits for the one before it.
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch(() => undefined); // one failure must not block the calls after it
  return result;
}

/** Shaped for Supabase's `auth.storage` option. */
export const secureStorage = {
  getItem: (key: string): Promise<string | null> => inTurn(() => read(key)),
  setItem: (key: string, value: string): Promise<void> => inTurn(() => write(key, value)),
  removeItem: (key: string): Promise<void> => inTurn(() => remove(key)),
};
