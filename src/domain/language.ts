// Language detection for what a person types, and a helper to pick copy per language.
// Ported from sukoon-android (src/language.mjs); behaviour and regexes are unchanged.

import type { Lang } from './types';

/** Any character in the Devanagari block means the person wrote in Hindi script. */
const DEVANAGARI = /[\u0900-\u097f]/u;

/**
 * Common Roman-script Hindi words. One whole-word hit marks a message as Hinglish.
 * A few are also English words (e.g. "pet", "sab"); the original list is kept as is.
 */
const HINGLISH_WORDS = [
  // "I", "my", "we", "you"
  'mujhe', 'mujko', 'mere', 'mera', 'meri', 'hum', 'aap',
  // "is", "are", "am", "has happened", "is going on"
  'hai', 'hain', 'hoon', 'hua', 'hui', 'raha', 'rahi',
  // Time words
  'aaj', 'kal', 'din', 'pehle', 'se',
  // Yes / no
  'nahi', 'nahin', 'haan', 'han', 'ji',
  // Body and symptoms
  'dard', 'bukhar', 'chakkar', 'saans', 'ulti', 'khansi', 'pet', 'pait', 'takleef', 'kamzori',
  // Things people ask for or say
  'batao', 'batata', 'batati', 'paani', 'pani', 'dawai', 'dava', 'kahan', 'kaise', 'kab',
  // Everyday words
  'theek', 'thik', 'achha', 'accha', 'bahut', 'zyada', 'kuch', 'bilkul', 'sirf', 'samajh',
  'pata', 'kaam', 'aaram', 'sab', 'jaisa', 'aisi', 'waisi',
];
const HINGLISH = new RegExp(`\\b(?:${HINGLISH_WORDS.join('|')})\\b`, 'i');

/**
 * A reply that is only digits, punctuation or a short acknowledgement
 * ("2", "98.6°", "ok", "none") says nothing about language.
 */
const LANGUAGE_NEUTRAL = /^(?:\s|[\d.,°%-]|yes|no|ok|okay|hmm|none)+$/i;

/** At least two Latin letters in a row. */
const LATIN_LETTERS = /[a-z]{2}/i;

/**
 * Which language a single message is written in.
 * `fallback` is returned when the message does not decide it (numbers, "ok", symbols).
 */
export function detectLanguage(text: string, fallback: Lang): Lang {
  if (DEVANAGARI.test(text)) return 'Hindi';
  if (HINGLISH.test(text)) return 'Hinglish';
  if (LANGUAGE_NEUTRAL.test(text)) return fallback;
  if (LATIN_LETTERS.test(text)) return 'English';
  return fallback;
}

/**
 * The language a conversation is in now: the latest user message that decides it.
 * Messages that do not decide it keep the language from before.
 */
export function conversationLanguage(userTexts: string[], fallback: Lang): Lang {
  return userTexts.reduce<Lang>((lang, text) => detectLanguage(text, lang), fallback);
}

/** Choose the copy for a language: `pick(lang, 'Hello', 'नमस्ते', 'Namaste')`. */
export function pick<T>(lang: Lang, en: T, hi: T, hing: T): T {
  if (lang === 'Hindi') return hi;
  if (lang === 'Hinglish') return hing;
  return en;
}
