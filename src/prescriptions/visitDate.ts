// The date of a doctor visit, typed as DD/MM/YYYY and stored as YYYY-MM-DD.

const DAY_FIRST = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/;
const EARLIEST_YEAR = 1900;

const DEVANAGARI_DIGITS = /[०-९]/g;

/** "१२/१०/२०२६" as "12/10/2026": a Hindi keyboard types its own digits, and \d does not match them. */
export const withLatinDigits = (text: string) =>
  text.replace(DEVANAGARI_DIGITS, (digit) => String(digit.charCodeAt(0) - '०'.charCodeAt(0)));

const two = (n: number) => String(n).padStart(2, '0');

/** Today's date (or `date`'s) written the way people type it: "05/01/2026". */
export function visitDateText(date: Date = new Date()): string {
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()}`;
}

const DIGITS = '[\\d०-९]';
const FULL_DAY = new RegExp(`^${DIGITS}{2}$`);
const FULL_MONTH = new RegExp(`^${DIGITS}{1,2}/${DIGITS}{2}$`);
const ONE_TOO_MANY = new RegExp(`^(${DIGITS}{2}|${DIGITS}{1,2}/${DIGITS}{2})(${DIGITS})$`);

/**
 * Puts in the slashes as a date is typed, since the phone's number keys have none. Only while digits are
 * being added at the end: taking letters away or correcting the middle is never interfered with.
 */
export function withSlashes(before: string, after: string): string {
  if (after.length <= before.length || !after.startsWith(before)) return after;
  if (FULL_DAY.test(after) || FULL_MONTH.test(after)) return `${after}/`;
  return after.replace(ONE_TOO_MANY, '$1/$2');
}

/**
 * "12/10/2026" (or "12-10-2026", "1/2/2026", or in Devanagari digits "१२/१०/२०२६") as "2026-10-12".
 * Null for text that is not a date, a day the calendar does not have (31/02/2026), a date before
 * 1900 or a day that has not happened yet: a visit is always in the past or today. `today` is a
 * parameter so tests can fix the day.
 */
export function parseVisitDate(text: string, today: Date = new Date()): string | null {
  const match = DAY_FIRST.exec(withLatinDigits(text).trim());
  if (match === null) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < EARLIEST_YEAR) return null;

  // Date rolls an impossible day (31 Feb) over into the next month, so a date that does not read
  // back the same was never real.
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;

  const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);
  if (date.getTime() > endOfToday.getTime()) return null;

  return `${year}-${two(month)}-${two(day)}`;
}
