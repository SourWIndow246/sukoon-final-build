// "today", "yesterday", "20 days ago", "3 months ago" in English, Hinglish and Hindi.

import { pick } from '../i18n/say';
import type { Lang } from './types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DAYS_PER_MONTH = 30;
const DAYS_PER_YEAR = 365;

/**
 * Whole calendar days from `from` to `now`, in local time. 23:50 yesterday to
 * 00:10 today is 1 day, and morning to evening on the same date is 0.
 * Going through UTC midnight of each local date keeps daylight-saving changes
 * (23- or 25-hour days) from shifting the count.
 */
function calendarDaysBetween(from: Date, now: Date): number {
  const fromDay = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const nowDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((nowDay - fromDay) / MS_PER_DAY);
}

/**
 * How long ago `from` was, relative to `now`, as short copy for a check-in row.
 *
 * - same day: "today"; the day before: "yesterday"
 * - under 30 days: days ("20 days ago")
 * - from 30 days: whole months of 30 days ("1 month ago", "3 months ago")
 * - from 365 days: whole years ("1 year ago", "2 years ago")
 *
 * A time in the future counts as today.
 */
export function timeAgo(from: Date, now: Date, lang: Lang): string {
  const days = Math.max(0, calendarDaysBetween(from, now));

  if (days === 0) return pick(lang, 'today', 'आज', 'aaj');
  if (days === 1) return pick(lang, 'yesterday', 'कल', 'kal');

  if (days < DAYS_PER_MONTH) {
    return pick(lang, `${days} days ago`, `${days} दिन पहले`, `${days} din pehle`);
  }

  if (days < DAYS_PER_YEAR) {
    const months = Math.floor(days / DAYS_PER_MONTH);
    if (months === 1) return pick(lang, '1 month ago', '1 महीना पहले', '1 mahina pehle');
    return pick(lang, `${months} months ago`, `${months} महीने पहले`, `${months} mahine pehle`);
  }

  const years = Math.floor(days / DAYS_PER_YEAR);
  if (years === 1) return pick(lang, '1 year ago', '1 साल पहले', '1 saal pehle');
  return pick(lang, `${years} years ago`, `${years} साल पहले`, `${years} saal pehle`);
}
