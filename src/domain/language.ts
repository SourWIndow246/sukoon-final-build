// Language detection for what a person types. It began as sukoon-android's src/language.mjs; since then
// one English symptom word inside a Hindi or Hinglish chat no longer turns the chat into English.
// The words of the app itself are picked with `say` (src/i18n); `pick` is its older name.

import { optionLanguage } from './questions';
import type { Lang } from './types';

export { pick } from '../i18n/say';

/** Any character in the Devanagari block means the person wrote in Hindi script. */
const DEVANAGARI = /[\u0900-\u097f]/u;

/**
 * Common Roman-script Hindi words. One whole-word hit marks a message as Hinglish.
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
  'dard', 'bukhar', 'chakkar', 'saans', 'ulti', 'khansi', 'pait', 'takleef', 'kamzori',
  'bukhaar', 'khoon', 'neend', 'thakan', 'dast', 'sardi', 'zukam', 'jalan', 'sujan',
  'peshab', 'peshaab', 'pareshani', 'bimari', 'beemari', 'khana',
  // Things people ask for or say
  'batao', 'batata', 'batati', 'paani', 'pani', 'dawai', 'dava', 'kahan', 'kaise', 'kab',
  // Everyday words
  'theek', 'thik', 'achha', 'accha', 'bahut', 'zyada', 'kuch', 'bilkul', 'sirf', 'samajh',
  'pata', 'kaam', 'aaram', 'sab', 'jaisa', 'aisi', 'waisi',
  'aur', 'mein', 'ho', 'rahe', 'gaya', 'gayi', 'badh', 'thoda', 'thodi',
];
const HINGLISH = new RegExp(`\\b(?:${HINGLISH_WORDS.join('|')})\\b`, 'i');

/** Hindi words that are English words too ("pet dog", "jet lag"): Hindi only where the chat already is. */
const EITHER = /\b(?:pet|lag)\b/i;

/**
 * English words that hold a sentence together. Two different ones mean the person wrote English; a
 * symptom word such as "fever" or "BP high" does not, because Hindi borrows those every day. Words
 * that are also Roman-script Hindi ("me", "to", "the", "is", "in", "so", "us") are left out, except
 * for a few that only count beside another.
 */
const ENGLISH_WORDS = new Set([
  'i', 'my', 'have', 'has', 'had', 'is', 'are', 'am', 'was', 'were', 'the', 'a', 'an', 'and', 'with', 'for', 'since',
  'not', 'can', 'cannot', 'it', 'been', 'of', 'he', 'she', 'his', 'her', 'they', 'this', 'that', 'but', 'when',
  'feel', 'feels', 'feeling', 'better', 'worse', 'getting', 'very', 'from', 'after',
]);
const ENGLISH_WORDS_NEEDED = 2;

function readsAsEnglish(text: string): boolean {
  const found = (text.toLowerCase().match(/[a-z]+/g) ?? []).filter((word) => ENGLISH_WORDS.has(word));
  return new Set(found).size >= ENGLISH_WORDS_NEEDED;
}

/**
 * A reply that is only digits, punctuation or a short acknowledgement
 * ("2", "98.6°", "ok", "none") says nothing about language.
 */
const LANGUAGE_NEUTRAL = /^(?:\s|[\d.,°%-]|yes|no|ok|okay|hmm|none)+$/i;

/** At least two Latin letters in a row. */
const LATIN_LETTERS = /[a-z]{2}/i;

/**
 * Which language a single message is written in. `fallback` is the language of the chat so far; it is
 * returned when the message does not decide (numbers, "ok", symbols, and in a Hindi or Hinglish chat
 * a few English words that make no English sentence). A tapped answer is in its own bank's language.
 */
export function detectLanguage(text: string, fallback: Lang): Lang {
  const tapped = optionLanguage(text);
  if (tapped !== null) return tapped;
  if (DEVANAGARI.test(text)) return 'Hindi';
  if (HINGLISH.test(text)) return 'Hinglish';
  if (LANGUAGE_NEUTRAL.test(text)) return fallback;
  if (readsAsEnglish(text)) return 'English';
  if (fallback !== 'English') return EITHER.test(text) ? 'Hinglish' : fallback;
  return LATIN_LETTERS.test(text) ? 'English' : fallback;
}

/**
 * The language a conversation is in now: the latest user message that decides it.
 * Messages that do not decide it keep the language from before.
 */
export function conversationLanguage(userTexts: string[], fallback: Lang): Lang {
  return userTexts.reduce<Lang>((lang, text) => detectLanguage(text, lang), fallback);
}
