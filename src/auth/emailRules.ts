// What counts as an email address and a sign-in code. Pure rules, no network.

/** The address as it is sent and compared: no surrounding spaces, lower case. */
export function normaliseEmail(s: string): string {
  return s.trim().toLowerCase();
}

/** A deliberately loose check (something@something.tld, no spaces). The server has the final say. */
export function isEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normaliseEmail(s));
}

/** The code with spaces removed, so "123 456" can be pasted as typed. */
export function normaliseCode(s: string): string {
  return s.replace(/\s/g, '');
}

/**
 * How long an emailed code can be. The Supabase project chooses the length (6 to 10 digits), so
 * the app never assumes one: the live project sends 8.
 */
export const CODE_MIN_LENGTH = 6;
export const CODE_MAX_LENGTH = 10;

/** Six to ten digits, once spaces are stripped. */
export function isCode(s: string): boolean {
  return /^\d{6,10}$/.test(normaliseCode(s));
}
