// Whether a password is good enough for a NEW backup. The file is made to be sent through WhatsApp,
// Drive or email, where anyone who gets it can guess without limit, so the few that are always tried
// first are refused. Opening an old backup never asks this: whatever locked it still opens it.

export const MIN_PASSWORD = 8;
/** Fewer digits than this, and nothing else, is a birth date or a phone number: quickly guessed. */
const MIN_DIGITS = 12;

const COMMON = ['password', 'passwort', 'sukoon', 'qwerty', 'iloveyou', 'welcome', 'admin', 'india', 'family', 'mummypapa', 'पासवर्ड', 'सुकून', 'परिवार', 'मम्मीपापा'];
/** Keys that sit side by side, and letters and numbers in order: followed in either direction. */
const RUNS = ['abcdefghijklmnopqrstuvwxyz', '01234567890123456789', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1q2w3e4r5t6y7u8i9o0p'].flatMap(
  (run) => [run, [...run].reverse().join('')],
);
/** Fewer in a row than this happens by chance in any word. */
const MIN_RUN = 3;
/** A password needs this many characters that are not part of a run: "ravi1234" has four. */
const MIN_OWN = 5;

/** How many characters are left once every run ("abcd", "1234", "ytrewq") is taken out. */
function outsideRuns(text: string): number {
  let own = 0;
  for (let at = 0; at < text.length; ) {
    let length = MIN_RUN;
    while (at + length <= text.length && RUNS.some((run) => run.includes(text.slice(at, at + length)))) length++;
    // The last length tried is the one that failed.
    const run = length > MIN_RUN ? length - 1 : 0;
    if (run === 0) own++;
    at += run || 1;
  }
  return own;
}

/** Said twice or more ("abcabcabc") is only as strong as said once. */
const once = (text: string) => text.replace(/^(.+?)\1+$/, '$1');
/** Without what is tacked on either end: numbers and signs, in Latin or Devanagari writing. */
const bare = (text: string) => text.replace(/^[^a-z\u0900-\u0963\u0971-\u097f]+|[^a-z\u0900-\u0963\u0971-\u097f]+$/g, '');
const SWAPPED: Record<string, string> = { '@': 'a', '4': 'a', '3': 'e', '1': 'i', '!': 'i', '0': 'o', $: 's', '5': 's' };
/** "p@ssw0rd" as the word it stands for. */
const unswapped = (text: string) => text.replace(/[@431!0$5]/g, (sign) => SWAPPED[sign]);

const DEVANAGARI_ZERO = 0x966;
const latinDigits = (text: string) => text.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - DEVANAGARI_ZERO));

export type PasswordProblem = 'short' | 'easy';

/** What is wrong with a new backup's password, or null when nothing is. */
export function passwordProblem(typed: string): PasswordProblem | null {
  const password = typed.normalize('NFC');
  if (password.length < MIN_PASSWORD) return 'short';
  const plain = latinDigits(password).toLowerCase();
  // "25-12-1984" and "98765 43210" are still only digits.
  const joined = plain.replace(/[\s\-/.,_]/g, '');
  if (/^\d*$/.test(joined) && joined.length < MIN_DIGITS) return 'easy';
  if (new Set(joined).size <= 2) return 'easy';
  if (outsideRuns(joined) < MIN_OWN) return 'easy';
  const single = once(joined);
  if (single !== joined && passwordProblem(single) !== null) return 'easy';
  // "Password1" and "123sukoon@" are the word with something tacked on.
  return COMMON.includes(once(unswapped(bare(joined)))) ? 'easy' : null;
}
