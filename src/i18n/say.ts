// The languages the app speaks, and the one helper that picks the words for a language.

import type { Lang } from '../domain/types';

export const LANGS: readonly Lang[] = ['English', 'Hinglish', 'Hindi'];

/** Whether a saved value is one of the three languages, so a damaged one is never applied. */
export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value);
}

/** Each language's name in its own words: what a language chip says, whatever the app speaks now. */
export const LANGUAGE_NAMES: Record<Lang, string> = { English: 'English', Hinglish: 'Hinglish', Hindi: 'हिन्दी' };

/** The words for a language: `say(lang, 'Hello', 'नमस्ते', 'Namaste')`. */
export function say<T>(lang: Lang, en: T, hi: T, hing: T): T {
  if (lang === 'Hindi') return hi;
  if (lang === 'Hinglish') return hing;
  return en;
}

/** The older name of `say`. */
export const pick = say;
