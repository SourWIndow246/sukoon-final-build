// The words of the care chat screen itself (not the engine's questions): the practice notice, the
// light box before a result, the composer. The ones that follow the language of the conversation
// are functions of it; the rest are fixed English that the product requires word for word.

import { pick } from '../i18n/say';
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
  return pick(lang, 'Tell us in your own words…', 'अपने शब्दों में बताएँ…', 'Apne shabdon mein batayein…');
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
  return pick(lang, 'Start a new check-in', 'नई बातचीत शुरू करें', 'Nayi baatcheet shuru karein');
}

/** Beside a question in the practice chat: take back the answer before it. */
export function changeLastAnswer(lang: Lang): string {
  return pick(lang, 'Change my last answer', 'पिछला जवाब बदलें', 'Pichhla jawab badlein');
}

/** Under a red result that could not be saved, with a "Try again" button. */
export function notSavedYet(lang: Lang): string {
  return pick(
    lang,
    'This result is not saved on the phone yet.',
    'यह नतीजा अभी फ़ोन में सेव नहीं हुआ है।',
    'Yeh nateeja abhi phone mein save nahi hua hai.',
  );
}

/** Over a smart check-in that can only be read, because the smart chat is off or resting. */
export function readOnlyNote(lang: Lang): string {
  return pick(
    lang,
    'You can read this smart chat, but it cannot go on while smart chat is off or resting.',
    'स्मार्ट चैट बंद है या आज की पूरी हो गई है, इसलिए इसे अभी सिर्फ़ पढ़ सकते हैं, आगे नहीं बढ़ा सकते।',
    'Smart chat band hai ya aaj ki poori ho gayi hai, isliye ise abhi sirf padh sakte hain, aage nahi badha sakte.',
  );
}

export function couldNotSave(lang: Lang): string {
  return pick(
    lang,
    'That was not saved. Please send it again.',
    'यह सेव नहीं हुआ। फिर से भेजें।',
    'Yeh save nahi hua. Phir se bhejein.',
  );
}

/** Sukoon could not answer. Only the smart chat needs the internet, so only it says to check. */
export function couldNotReply(lang: Lang, smart: boolean): string {
  return smart
    ? pick(
        lang,
        "Sukoon couldn't reply. Check the internet and try again.",
        'सुकून जवाब नहीं दे पाया। इंटरनेट देखें और फिर कोशिश करें।',
        'Sukoon jawab nahi de paya. Internet dekhein aur phir koshish karein.',
      )
    : pick(
        lang,
        "Sukoon couldn't reply. Please try again.",
        'सुकून जवाब नहीं दे पाया। फिर से कोशिश करें।',
        'Sukoon jawab nahi de paya. Phir se koshish karein.',
      );
}

export function tryAgain(lang: Lang): string {
  return pick(lang, 'Try again', 'फिर से कोशिश करें', 'Phir se koshish karein');
}

export function sendLabel(lang: Lang): string {
  return pick(lang, 'Send', 'भेजें', 'Bhejein');
}

/** The question when an unfinished check-in is waiting, and its two answers. */
export function resumeTitle(lang: Lang): string {
  return pick(lang, 'Carry on from last time?', 'पिछली बातचीत आगे बढ़ाएँ?', 'Pichhli baatcheet aage badhayein?');
}

export function startedAgo(lang: Lang, when: string): string {
  return pick(lang, `Started ${when}`, `${when} शुरू हुई थी`, `${when} shuru hui thi`);
}

export function continueLabel(lang: Lang): string {
  return pick(lang, 'Continue', 'आगे बढ़ें', 'Aage badhein');
}

export function startAgainLabel(lang: Lang): string {
  return pick(lang, 'Start again', 'नए सिरे से शुरू करें', 'Naye sire se shuru karein');
}

export function chatDidNotOpen(lang: Lang): string {
  return pick(
    lang,
    'The chat could not open. Please try again.',
    'चैट नहीं खुल पाई। फिर से कोशिश करें।',
    'Chat nahi khul payi. Phir se koshish karein.',
  );
}

export function personNotFound(lang: Lang): string {
  return pick(lang, "We couldn't find this person.", 'यह व्यक्ति नहीं मिला।', 'Yeh vyakti nahi mila.');
}
