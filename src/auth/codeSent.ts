// Which email a sign-in code was just sent to, kept on the phone for a few minutes. Android may close the
// app while the person is in their mail app reading the code; without this they would start over, and asking
// for another code at once is refused. Only the address and the time are kept, never the code.

import * as SecureStore from 'expo-secure-store';

export type CodeSent = {
  /** As it was typed. */
  email: string;
  /** When it was sent, in ms. */
  at: number;
};

const KEY = 'codeSentTo';
const KEPT_MS = 10 * 60 * 1000;

/** The code sent in the last few minutes, or null. Read at once, so the first screen is right. */
export function readCodeSent(now: number = Date.now()): CodeSent | null {
  try {
    const saved = SecureStore.getItem(KEY);
    if (saved === null) return null;
    const { email, at } = JSON.parse(saved) as Partial<CodeSent>;
    // A time to come means the phone's clock was moved: as good as old.
    if (typeof email === 'string' && typeof at === 'number' && at <= now && now - at < KEPT_MS) return { email, at };
    void storeCodeSent(null);
  } catch {
    // It cannot be read, so the person starts from their email as before.
  }
  return null;
}

/** Remember a code that was sent, or forget it (null) once someone is signed in. */
export async function storeCodeSent(sent: CodeSent | null): Promise<void> {
  try {
    if (sent === null) await SecureStore.deleteItemAsync(KEY);
    else await SecureStore.setItemAsync(KEY, JSON.stringify(sent));
  } catch {
    // The open screen still knows.
  }
}
