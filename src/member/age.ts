// How old somebody is, as it is typed: in years, in months for a baby, or as a birth date of which often
// only the year is known. Kept as text while the form is open, and turned into what is stored by ageFields.

import { ageIsKnown } from '../domain/age';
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
 * The age fields a form stands for. Only the way that is chosen counts, so months typed and then given up
 * for years do not linger. For someone who has died the years are the age they lived to, whatever the birth date.
 */
export function ageFields(entry: AgeEntry, passedAway: boolean): Pick<Partial<Member>, 'age' | 'ageMonths' | 'bornOn'> {
  const years = entry.years === '' ? {} : { age: Number(entry.years) };
  switch (entry.mode) {
    case 'years':
      return { ...years, bornOn: null };
    case 'months':
      // Not a number asks for the months, where nothing at all would ask for the age in years.
      return entry.months === '' ? { ...(passedAway ? {} : { ageMonths: Number.NaN }), bornOn: null } : { ageMonths: Number(entry.months), bornOn: null };
    case 'birth':
      return passedAway ? { ...years, bornOn: birthDate(entry) } : { bornOn: birthDate(entry) ?? '' };
  }
}
