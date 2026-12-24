// Dates, times and ages as plain text, the same on every phone. Written by hand rather than with Intl
// so a check-in reads "20 Oct 2026" whatever the phone's region or its Intl support. English is the
// default, which the doctor's PDF keeps.

import { say } from '../i18n/say';
import type { Lang } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const HINDI_MONTHS = [
  'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
];

const HOURS_ON_CLOCK = 12;

/** "20 Oct 2026", or "20 अक्टूबर 2026" in Hindi, in the phone's own time zone. */
export function formatDate(date: Date, lang: Lang = 'English'): string {
  const months = say(lang, MONTHS, HINDI_MONTHS, MONTHS);
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * A stored day, "2026-10-12", as "12 Oct 2026". Built from its own parts, never parsed as a
 * timestamp, so it cannot slip a day in a time zone behind UTC.
 */
export function formatDay(day: string, lang: Lang = 'English'): string {
  const [year, month, date] = day.split('-').map(Number);
  return formatDate(new Date(year, month - 1, date), lang);
}

/** "3:30 pm": a 12-hour clock, with midnight as 12 am and noon as 12 pm. Hindi phones say am and pm too. */
export function formatTime(date: Date): string {
  const hour = date.getHours() % HOURS_ON_CLOCK || HOURS_ON_CLOCK;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hour}:${minutes} ${date.getHours() < HOURS_ON_CLOCK ? 'am' : 'pm'}`;
}

/** "20 Oct 2026, 3:30 pm". */
export function formatDateTime(date: Date, lang: Lang = 'English'): string {
  return `${formatDate(date, lang)}, ${formatTime(date)}`;
}

/**
 * An age as people say it: "62 years", "1 year", "Under 1 year". `months` is a baby's or toddler's age
 * in months, when it is known, and then it is used instead: "8 months".
 */
export function ageText(age: number, lang: Lang = 'English', months?: number): string {
  if (months !== undefined) {
    if (months < 1) return say(lang, 'Under 1 month', '1 महीने से कम', '1 mahine se kam');
    if (months === 1) return say(lang, '1 month', '1 महीना', '1 mahina');
    return say(lang, `${months} months`, `${months} महीने`, `${months} mahine`);
  }
  if (age < 1) return say(lang, 'Under 1 year', '1 साल से कम', '1 saal se kam');
  return say(lang, age === 1 ? '1 year' : `${age} years`, `${age} साल`, `${age} saal`);
}
