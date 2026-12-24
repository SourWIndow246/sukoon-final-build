// The words History says itself, in the app's language. The delete sheet is also opened from a result, and
// then follows the language of that chat.

import type { Lang } from '../domain/types';
import { say } from '../i18n/say';

export const historyTitle = (lang: Lang) => say(lang, 'Your health story.', 'आपकी सेहत की कहानी', 'Aapki sehat ki kahani');

/** Above each row of choices, and what each row is for to a screen reader. */
export const whoseTitle = (lang: Lang) => say(lang, 'Whose check-ins', 'किसकी बातचीत', 'Kiski baatcheet');
export const howTitle = (lang: Lang) => say(lang, 'How it went', 'नतीजा क्या था', 'Nateeja kya tha');
export const everyone = (lang: Lang) => say(lang, 'Everyone', 'सब लोग', 'Sab log');
export const allLights = (lang: Lang) => say(lang, 'All', 'सब', 'Sab');
export const showAll = (lang: Lang) => say(lang, 'Show all', 'सब दिखाएँ', 'Sab dikhayein');

/** What the list is narrowed to, said in words above it: about the list, never about how someone is now. Null when it is not narrowed. */
export function filterLine(name: string | null, light: string | null, lang: Lang): string | null {
  if (name !== null && light !== null) {
    return say(
      lang,
      `Showing check-ins for ${name} with the result “${light}”`,
      `दिखा रहे हैं: ${name} की बातचीत, नतीजा “${light}”`,
      `Dikha rahe hain: ${name} ki baatcheet, nateeja “${light}”`,
    );
  }
  if (name !== null) {
    return say(lang, `Showing check-ins for ${name}`, `दिखा रहे हैं: ${name} की बातचीत`, `Dikha rahe hain: ${name} ki baatcheet`);
  }
  if (light === null) return null;
  return say(
    lang,
    `Showing check-ins with the result “${light}”`,
    `दिखा रहे हैं: वे बातचीत जिनका नतीजा “${light}” था`,
    `Dikha rahe hain: woh baatcheet jinka nateeja “${light}” tha`,
  );
}

export const noneYet = (lang: Lang) => say(lang, 'No check-ins yet.', 'अभी कोई बातचीत नहीं हुई।', 'Abhi koi baatcheet nahi hui.');
export const noneYetHint = (lang: Lang) =>
  say(lang, 'After a care chat, it shows up here.', 'बातचीत के बाद वह यहाँ दिखेगी।', 'Baatcheet ke baad woh yahan dikhegi.');
export const startChat = (lang: Lang) => say(lang, 'Start a care chat', 'बातचीत शुरू करें', 'Baatcheet shuru karein');

export const nothingMatches = (lang: Lang) =>
  say(lang, 'No check-ins like that', 'ऐसी कोई बातचीत नहीं मिली', 'Aisi koi baatcheet nahi mili');
export const nothingMatchesHint = (lang: Lang) =>
  say(lang, 'Your other check-ins are still here.', 'बाकी सारी बातचीत यहीं है।', 'Baaki saari baatcheet yahin hai.');

export const historyFailed = (lang: Lang) =>
  say(lang, 'Your check-ins could not be loaded.', 'आपकी बातचीत नहीं खुल पाई।', 'Aapki baatcheet nahi khul payi.');
export const olderCheckins = (lang: Lang) => say(lang, 'Show older check-ins', 'पुरानी बातचीत दिखाएँ', 'Purani baatcheet dikhayein');
export const olderFailed = (lang: Lang) =>
  say(lang, 'The older ones could not be loaded.', 'पुरानी बातचीत नहीं खुल पाई।', 'Purani baatcheet nahi khul payi.');

export const todayTitle = (lang: Lang) => say(lang, 'Today', 'आज', 'Aaj');
export const yesterdayTitle = (lang: Lang) => say(lang, 'Yesterday', 'कल', 'Kal');

/** The small tag on a row: the practice chat, or the smart (AI) one. */
export const kindTag = (practice: boolean, lang: Lang) => (practice ? say(lang, 'Practice', 'अभ्यास', 'Practice') : 'AI');
/** The same for a screen reader, in a few more words. */
export const kindSpoken = (practice: boolean, lang: Lang) =>
  practice
    ? say(lang, 'practice check-in', 'अभ्यास बातचीत', 'practice baatcheet')
    : say(lang, 'AI check-in', 'AI से बातचीत', 'AI se baatcheet');

/** What a screen reader says a tap on a row does. */
export const opensResult = (lang: Lang) => say(lang, 'Opens the result', 'नतीजा खोलता है', 'Nateeja kholta hai');
export const opensChat = (lang: Lang) =>
  say(lang, 'Opens the chat to finish it', 'बातचीत पूरी करने के लिए खोलता है', 'Baatcheet poori karne ke liye kholta hai');
/** The same for an unfinished one about someone who has died, which nobody is asked to finish. */
export const opensToRead = (lang: Lang) =>
  say(lang, 'Opens the chat to read it', 'बातचीत पढ़ने के लिए खोलता है', 'Baatcheet padhne ke liye kholta hai');

/** Under the list: holding a row is the only way to delete one that was never finished. */
export const holdHint = (lang: Lang) =>
  say(lang, 'Press and hold a check-in to delete it.', 'हटाने के लिए बातचीत को दबाकर रखें।', 'Hatane ke liye baatcheet ko dabakar rakhein.');

export const deleteWord = (lang: Lang) => say(lang, 'DELETE', 'हटाएँ', 'HATAO');
export const deleteAction = (lang: Lang) => say(lang, 'Delete', 'हटाएँ', 'Hatayein');
export const deleteTitle = (lang: Lang) => say(lang, 'Delete this check-in?', 'यह बातचीत हटाएँ?', 'Yeh baatcheet hatayein?');
export const deleteExplain = (lang: Lang) =>
  say(
    lang,
    'The check-in and its whole conversation will go from this phone. This cannot be undone.',
    'यह पूरी बातचीत और उसका नतीजा फ़ोन से हट जाएगा और वापस नहीं आएगा।',
    'Yeh poori baatcheet aur uska nateeja phone se hat jayega aur wapas nahi aayega.',
  );
/** Over the box, and its name to a screen reader. */
export const deleteField = (lang: Lang) =>
  say(lang, 'Type DELETE to confirm', 'पक्का करने के लिए “हटाएँ” लिखें', 'Pakka karne ke liye HATAO likhein');
export const deleteNo = (lang: Lang) => say(lang, 'Keep it', 'रहने दें', 'Rehne dein');
export const deletedToast = (lang: Lang) => say(lang, 'Check-in deleted', 'बातचीत हट गई', 'Baatcheet hat gayi');
export const deleteFailed = (lang: Lang) =>
  say(lang, 'Not deleted. Please try again.', 'नहीं हटी। फिर से कोशिश करें।', 'Nahi hati. Phir se koshish karein.');
