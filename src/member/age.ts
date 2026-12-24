// How old somebody is, as it is typed: in years, in months for a baby, or as a birth date of which often
// only the year is known. Kept as text while the form is open, and turned into what is stored by ageFields.

import { ageFromBirth, ageIsKnown, dayOf, isBornOn } from '../domain/age';
import type { Member } from '../domain/types';

export type AgeMode = 'years' | 'months' | 'birth';
export type AgeEntry = { mode: AgeMode; years: string; months: string; day: string; month: string; year: string };

export const AGE_MODES: AgeMode[] = ['years', 'months', 'birth'];
export const BLANK_AGE: AgeEntry = { mode: 'years', years: '', months: '', day: '', month: '', year: '' };

/** What the form shows for somebody already saved: the way their age was given is the way it opens. */
export function ageEntryOf(existing: Member | undefined): AgeEntry {
  if (existing === undefined) return BLANK_AGE;
  const [year = '', month = '', day = ''] = existing.bornOn?.split('-') ?? [];
  const mode = existing.bornOn !== null ? 'birth' : existing.ageMonths !== undefined ? 'months' : 'years';
  return {
    mode,
    years: ageIsKnown(existing) ? String(existing.age) : '',
    months: existing.ageMonths === undefined ? '' : String(existing.ageMonths),
    day,
    month,
    year,
  };
}

/** As much of a birth date as was typed: "1961", "1961-05" or "1961-05-09"; null when all of it is empty. */
function birthDate({ day, month, year }: AgeEntry): string | null {
  if (day === '' && month === '' && year === '') return null;
  // A day says nothing without its month. What cannot be a date is left for validateBasics to refuse.
  if (day !== '' && month === '') return `${year}--${day}`;
  return [year, month, day].filter((part) => part !== '').map((part) => part.padStart(2, '0')).join('-');
}

/**
 * The birth date to keep when the age is given in years or months instead: the one filled in, as long as
 * it says the same age. For someone who has died it only has to leave room for the years they lived.
 */
function birthBeside(entry: AgeEntry, given: { age?: number; ageMonths?: number }, passedAway: boolean, today: string): string | null {
  const born = birthDate(entry);
  if (born === null || !isBornOn(born, today)) return null;
  const then = ageFromBirth(born, today);
  if (passedAway) return (given.age ?? Math.floor((given.ageMonths ?? 0) / 12)) <= then.age ? born : null;
  const same = given.ageMonths === undefined ? given.age === then.age : given.ageMonths === then.ageMonths;
  return same ? born : null;
}

/**
 * The age fields a form stands for. Only the way that is chosen counts, so months typed and then given up
 * for years do not linger; a birth date stays while it agrees with them. For someone who has died the years
 * are the age they lived to, whatever the birth date.
 */
export function ageFields(entry: AgeEntry, passedAway: boolean, today: string = dayOf(new Date())): Pick<Partial<Member>, 'age' | 'ageMonths' | 'bornOn'> {
  const years = entry.years === '' ? {} : { age: Number(entry.years) };
  switch (entry.mode) {
    case 'years':
      return { ...years, bornOn: birthBeside(entry, years, passedAway, today) };
    case 'months':
      // Not a number asks for the months, where nothing at all would ask for the age in years.
      if (entry.months === '') return { ...(passedAway ? {} : { ageMonths: Number.NaN }), bornOn: birthBeside(entry, {}, passedAway, today) };
      return { ageMonths: Number(entry.months), bornOn: birthBeside(entry, { ageMonths: Number(entry.months) }, passedAway, today) };
    case 'birth':
      return passedAway ? { ...years, bornOn: birthDate(entry) } : { bornOn: birthDate(entry) ?? '' };
  }
}

/** Whether a birth date that was filled in will not be saved, because the age given instead says otherwise. */
export function birthLeftOut(entry: AgeEntry, passedAway: boolean, today: string = dayOf(new Date())): boolean {
  if (entry.mode === 'birth' || (entry.mode === 'years' ? entry.years : entry.months) === '') return false;
  const born = birthDate(entry);
  return born !== null && isBornOn(born, today) && ageFields(entry, passedAway, today).bornOn === null;
}
