// Whether a password is good enough for a NEW backup. The file is made to be sent through WhatsApp,
// Drive or email, where anyone who gets it can guess without limit, so the few that are always tried
// first are refused. Opening an old backup never asks this: whatever locked it still opens it.

export const MIN_PASSWORD = 8;
/** Fewer digits than this, and nothing else, is a birth date or a phone number: quickly guessed. */
const MIN_DIGITS = 12;

const COMMON = ['password', 'passwort', 'passw0rd', 'sukoon', 'qwerty', 'iloveyou', 'welcome', 'admin', 'india', 'family', 'mummypapa'];
/** Keys that sit side by side, and letters and numbers in order: followed in either direction. */
const RUNS = ['abcdefghijklmnopqrstuvwxyz', '01234567890123456789', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

const DEVANAGARI_ZERO = 0x966;
const latinDigits = (text: string) => text.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - DEVANAGARI_ZERO));

export type PasswordProblem = 'short' | 'easy';

/** What is wrong with a new backup's password, or null when nothing is. */
export function passwordProblem(password: string): PasswordProblem | null {
  if (password.length < MIN_PASSWORD) return 'short';
  const plain = latinDigits(password).toLowerCase();
  // "25-12-1984" and "98765 43210" are still only digits.
  const joined = plain.replace(/[\s\-/.,_]/g, '');
  if (/^\d*$/.test(joined) && joined.length < MIN_DIGITS) return 'easy';
  if (new Set(joined).size <= 2) return 'easy';
  if (RUNS.some((run) => run.includes(joined) || run.includes([...joined].reverse().join('')))) return 'easy';
  // "Password1" and "sukoon@2026" are the word with something tacked on the end.
  return COMMON.includes(joined.replace(/[^a-z]+$/, '')) ? 'easy' : null;
}
