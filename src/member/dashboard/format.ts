// Small pieces of wording the dashboard sections share.

import type { Light } from '../../domain/types';

/** "62 years", and "1 year" for a one-year-old. */
export function ageText(age: number): string {
  return age === 1 ? '1 year' : `${age} years`;
}

/** The word that goes with each traffic light, so colour is never the only cue. */
export const LIGHT_WORDS: Record<Light, string> = {
  green: 'Care at home',
  yellow: 'Observe',
  red: 'Urgent',
};

/** Shown for a check-in that has no light yet because the chat was never finished. */
export const UNFINISHED_WORD = 'Not finished';
