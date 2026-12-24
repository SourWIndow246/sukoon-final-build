// How old someone is today. Two things can be known: when they were born (a year, a month or a day),
// or the age somebody typed and the day it was typed on. Ages are worked out from those each time a
// person is read, so a child grows up and nobody stays 59. This is the only place that does it, so
// the chat, the AI, the tree and the doctor's PDF all use the same age.

/** The oldest age Sukoon and its server take. */
export const AGE_MAX = 120;
/** Under this age a person is a child unless the family says otherwise. */
export const ADULT_AGE = 18;
/** Under this many months an age is given in months too: "8 months" says more than "0 years". */
export const MONTHS_SHOWN_UNDER = 24;

const BORN_ON = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

const pad = (n: number) => String(n).padStart(2, '0');

/** A moment as its day in the phone's own time zone, YYYY-MM-DD. */
export function dayOf(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const daysIn = (year: number, month: number) => new Date(year, month, 0).getDate();

/** The first and last day a birth date could mean, and whether its month is known. Null when it is not a date. */
function span(bornOn: string): { first: string; last: string; monthKnown: boolean } | null {
  const match = BORN_ON.exec(bornOn);
  if (match === null) return null;
  const [, year, month, day] = match;
  if (month === undefined) return { first: `${year}-01-01`, last: `${year}-12-31`, monthKnown: false };
  if (Number(month) < 1 || Number(month) > 12) return null;
  const length = daysIn(Number(year), Number(month));
  if (day === undefined) return { first: `${year}-${month}-01`, last: `${year}-${month}-${pad(length)}`, monthKnown: true };
  if (Number(day) < 1 || Number(day) > length) return null;
  return { first: bornOn, last: bornOn, monthKnown: true };
}

/** Whether this is a birth date Sukoon can use: YYYY, YYYY-MM or YYYY-MM-DD, not in the future and not over 120 years ago. */
export function isBornOn(text: string, today: string = dayOf(new Date())): boolean {
  const range = span(text);
  return range !== null && range.first <= today && Number(today.slice(0, 4)) - Number(text.slice(0, 4)) <= AGE_MAX;
}

/** Whole months from one day to a later one; 0 when the second is not later. */
export function monthsBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  return Math.max(0, (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0));
}

/** An age as people say it, with the months for a small child when they are known. */
export type Age = { age: number; ageMonths?: number };

function fromMonths(months: number, monthKnown: boolean): Age {
  const age = Math.min(AGE_MAX, Math.floor(months / 12));
  return monthKnown && months < MONTHS_SHOWN_UNDER ? { age, ageMonths: months } : { age };
}

/**
 * The age on `today` of someone born on `bornOn`, which must be a birth date (see isBornOn). When
 * only the month or year is known, a small child counts as young as they could be and everyone else
 * as old as they could be: that is the careful side for a baby's fever, and for the rule for 60 and over.
 */
export function ageFromBirth(bornOn: string, today: string): Age {
  const range = span(bornOn);
  if (range === null) throw new Error('Not a birth date.');
  const youngest = monthsBetween(range.last, today);
  if (youngest < MONTHS_SHOWN_UNDER) return fromMonths(youngest, range.monthKnown);
  return fromMonths(monthsBetween(range.first, today), range.monthKnown);
}

/** What is stored about someone's age: as typed, the day it was typed, and the birth date if known. */
export type AgeFacts = Age & { ageNotedOn: string | null; bornOn: string | null; passedAway: boolean };

/**
 * Whether the age says something. For someone who has died it may not be known, and is then only a
 * stand-in for the green of their leaf (see toMember in memberForm): no day was noted for it. Never show
 * or print an age without asking this about someone who may have died.
 */
export function ageIsKnown({ passedAway, ageNotedOn }: Pick<AgeFacts, 'passedAway' | 'ageNotedOn'>): boolean {
  return !passedAway || ageNotedOn !== null;
}

/** How old they are on `today`. For someone who has died it is the age they lived to, which stands still. */
export function currentAge({ age, ageMonths, ageNotedOn, bornOn, passedAway }: AgeFacts, today: string): Age {
  if (passedAway) return ageMonths === undefined ? { age } : { age, ageMonths };
  if (bornOn !== null && span(bornOn) !== null) return ageFromBirth(bornOn, today);
  const since = ageNotedOn === null ? 0 : monthsBetween(ageNotedOn, today);
  if (ageMonths !== undefined) return fromMonths(ageMonths + since, true);
  return { age: Math.min(AGE_MAX, age + Math.floor(since / 12)) };
}
