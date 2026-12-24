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
  'tha', 'thi', 'ko', 'ka', 'ki',
  // Time words
  'aaj', 'kal', 'din', 'pehle', 'se', 'subah', 'raat', 'hafte', 'baar',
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
  'aur', 'mein', 'ho', 'rahe', 'gaya', 'gayi', 'badh', 'thoda', 'thodi', 'kharab',
];
const HINGLISH = new RegExp(`\\b(?:${HINGLISH_WORDS.join('|')})\\b`, 'i');

/**
 * English words that hold a sentence together. Two different ones mean the person wrote English; a
 * symptom word such as "fever" or "BP high" does not, because Hindi borrows those every day. Words
 * that are also Roman-script Hindi ("me", "to", "in", "so", "us", "pet", "lag") are left out.
 */
const ENGLISH_WORDS = new Set([
  'i', 'my', 'have', 'has', 'had', 'are', 'am', 'was', 'were', 'a', 'an', 'with', 'for', 'since',
  'not', 'can', 'cannot', 'it', 'been', 'of', 'he', 'she', 'his', 'her', 'they', 'this', 'that', 'but', 'when',
  'feel', 'feels', 'feeling', 'better', 'worse', 'getting', 'very', 'from', 'after',
]);
const ENGLISH_WORDS_NEEDED = 2;

/** English words that Hindi has or borrows ("is hafte", "fever and cold"): they count only beside one of the words above. */
const HELPING_WORDS = new Set(['is', 'and']);

/** "the pain", but not "doctor the": the Hindi "the" (were) ends what is being said. */
const ENGLISH_THE = /\bthe\s+[a-z]/i;

function readsAsEnglish(text: string): boolean {
  const words = new Set(text.toLowerCase().match(/[a-z]+/g) ?? []);
  const count = (list: Set<string>) => [...words].filter((word) => list.has(word)).length;
  const clear = count(ENGLISH_WORDS) + (ENGLISH_THE.test(text) ? 1 : 0);
  return clear > 0 && clear + count(HELPING_WORDS) >= ENGLISH_WORDS_NEEDED;
}

/**
 * An English option this short ("Not sure", "Improving") is also something people type inside Hindi, so
 * on its own it does not turn a Hindi or Hinglish chat into English.
 */
const SHORT_OPTION_WORDS = 3;
const isShort = (text: string) => text.trim().split(/\s+/).length <= SHORT_OPTION_WORDS;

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
 * a few English words that make no English sentence). A tapped answer is in its own bank's language,
 * except a short English one, which leaves the chat as it was.
 */
export function detectLanguage(text: string, fallback: Lang): Lang {
  const tapped = optionLanguage(text);
  if (tapped !== null && !(tapped === 'English' && isShort(text))) return tapped;
  if (DEVANAGARI.test(text)) return 'Hindi';
  if (HINGLISH.test(text)) return 'Hinglish';
  if (LANGUAGE_NEUTRAL.test(text)) return fallback;
  if (readsAsEnglish(text)) return 'English';
  if (fallback !== 'English') return fallback;
  return LATIN_LETTERS.test(text) ? 'English' : fallback;
}

/**
 * The language a conversation is in now: the latest user message that decides it.
 * Messages that do not decide it keep the language from before.
 */
export function conversationLanguage(userTexts: string[], fallback: Lang): Lang {
  return userTexts.reduce<Lang>((lang, text) => detectLanguage(text, lang), fallback);
}
