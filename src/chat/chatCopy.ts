// The words of the care chat screen itself (not the engine's questions): the practice notice, the
// light box before a result, the composer. The ones that follow the language of the conversation
// are functions of it; the rest are fixed English that the product requires word for word.

import { pick } from '../domain/language';
import type { Lang } from '../domain/types';

/** Shown on every practice chat, exactly as written. */
export const PRACTICE_BANNER = 'Practice conversation — not a medical assessment';

/** The back button on the chat and result screens, in the language of the chat. */
export function backLabel(lang: Lang): string {
  return pick(lang, 'Back', 'वापस', 'Wapas');
}

/** The tag on a practice result. */
export const PRACTICE_RESULT = 'Practice result';

/**
 * The notice again in the person's language, shown beneath the English one. English needs none.
 */
export function practiceNote(lang: Lang): string | null {
  return pick<string | null>(
    lang,
    null,
    'यह अभ्यास बातचीत है — डॉक्टर जैसी जाँच नहीं',
    'Yeh practice baatcheet hai — doctor jaisi jaanch nahi',
  );
}

export function composerPlaceholder(lang: Lang): string {
  return pick(lang, 'Tell us in your own words…', 'Apne shabdon mein batayein…', 'Apne shabdon mein batayein…');
}

/** Read out for the typing dots while Sukoon's reply is on its way. */
export function writingLabel(lang: Lang): string {
  return pick(lang, 'Sukoon is writing…', 'सुकून लिख रहा है…', 'Sukoon likh raha hai…');
}

/** The light box's big line while the chat is still going. */
export function listeningLabel(lang: Lang): string {
  return pick(lang, 'Still listening…', 'सुन रहे हैं…', 'Sun rahe hain…');
}

/** And the line under it. */
export function listeningSub(lang: Lang): string {
  return pick(
    lang,
    'The light turns on once Sukoon is sure',
    'जब सुकून को यकीन होगा, तब बत्ती जलेगी',
    'Jab Sukoon ko yakeen hoga, tab batti jalegi',
  );
}

/** What a screen reader says for the progress line. */
export function progressLabel(lang: Lang, answered: number, expected: number): string {
  const done = Math.min(answered, expected);
  return pick(
    lang,
    `${done} of ${expected} questions answered`,
    `${expected} में से ${done} सवाल हो गए`,
    `${expected} mein se ${done} sawaal ho gaye`,
  );
}

/** The finished card's way to the full result. */
export function seeFullResult(lang: Lang): string {
  return pick(lang, 'See the full result', 'पूरा नतीजा देखें', 'Poora nateeja dekhein');
}

/** The finished card's fresh start. */
export function startNewCheckin(lang: Lang): string {
  return pick(lang, 'Start a new check-in', 'नई जाँच शुरू करें', 'Nayi jaanch shuru karein');
}
