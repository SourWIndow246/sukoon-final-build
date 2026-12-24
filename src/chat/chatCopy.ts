// The words of the Care chat tab and of the care chat screen itself (not the engine's questions): the
// practice notice, the lanterns before a result, the composer. The ones that follow the language of the conversation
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

/** Beside the unlit lanterns while the chat is still going. */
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

/** The same beside the twig on a short phone, where a second line would cost the thread its room. */
export function progressShort(lang: Lang, answered: number, expected: number): string {
  const done = Math.min(answered, expected);
  return pick(lang, `${done} of ${expected}`, `${expected} में से ${done}`, `${expected} mein se ${done}`);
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
    'This result is not saved on the phone yet. If you leave this chat now, it may be lost.',
    'यह नतीजा अभी फ़ोन में सेव नहीं हुआ है। अभी बातचीत से बाहर गए तो यह खो सकता है।',
    'Yeh nateeja abhi phone mein save nahi hua hai. Abhi baatcheet se bahar gaye toh yeh kho sakta hai.',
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

/** Under a check-in about someone who has died. */
export function readOnlyInMemory(lang: Lang, name: string): string {
  return pick(
    lang,
    `You can read this check-in here. ${name} is in our memory, so it does not go on.`,
    `यह बातचीत यहाँ पढ़ सकते हैं। ${name} हमारी यादों में हैं, इसलिए यह आगे नहीं बढ़ेगी।`,
    `Yeh baatcheet yahan padh sakte hain. ${name} hamari yaadon mein hain, isliye yeh aage nahi badhegi.`,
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

/** "Change my last answer" did not work: the answer is as it was, and nothing was sent. */
export function couldNotUndo(lang: Lang): string {
  return pick(
    lang,
    'Your answer was not changed. Please try again.',
    'आपका जवाब नहीं बदला। फिर से कोशिश करें।',
    'Aapka jawab nahi badla. Phir se koshish karein.',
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

// Speaking and typing.

/** The microphone button. A screen reader adds `startVoice` or `stopVoice` from voiceCopy. */
export function speakLabel(lang: Lang): string {
  return pick(lang, 'Speak', 'बोलिए', 'Boliye');
}

export function stopLabel(lang: Lang): string {
  return pick(lang, 'Stop', 'बस', 'Bas');
}

/** Shown while the phone is hearing the person; "Stop" is the word on the button. */
export function listeningNow(lang: Lang): string {
  return pick(lang, 'Listening… tap Stop when you finish.', 'सुन रहे हैं… पूरा होने पर “बस” दबाएँ।', 'Sun rahe hain… poora hone par “Bas” dabayein.');
}

/** Words that were not taken because a reply is on its way. Words of an emergency always are. */
export function stillReplying(lang: Lang): string {
  return pick(
    lang,
    'Not sent yet. Sukoon is still replying; send it after that.',
    'अभी भेजा नहीं गया। सुकून जवाब दे रहा है, उसके बाद भेजें।',
    'Abhi bheja nahi gaya. Sukoon jawab de raha hai, uske baad bhejein.',
  );
}

/** Words that were not taken because the reply before them failed, or the smart chat is resting. */
export function chooseAboveFirst(lang: Lang): string {
  return pick(
    lang,
    'Not sent yet. First choose a button above, then send it.',
    'अभी भेजा नहीं गया। पहले ऊपर का कोई बटन दबाएँ, फिर भेजें।',
    'Abhi bheja nahi gaya. Pehle upar ka koi button dabayein, phir bhejein.',
  );
}

/** Said once each time the speaker is turned on, so its icon is not the only explanation. */
export function readingAloud(lang: Lang): string {
  return pick(lang, 'Sukoon will read its messages aloud.', 'अब सुकून अपने संदेश बोलकर सुनाएगा।', 'Ab Sukoon apne message bolkar sunayega.');
}

export function choiceNotSaved(lang: Lang): string {
  return pick(
    lang,
    'Your choice was not saved. Please try again.',
    'आपकी पसंद सेव नहीं हुई। फिर से कोशिश करें।',
    'Aapki pasand save nahi hui. Phir se koshish karein.',
  );
}

export function noEmailApp(lang: Lang, address: string): string {
  return pick(
    lang,
    `No email app found. Write to ${address}.`,
    `ईमेल ऐप नहीं मिला। ${address} पर लिखें।`,
    `Email app nahi mila. ${address} par likhein.`,
  );
}

/** Under an unfinished check-in from days ago, because its answers may no longer be true. */
export function resumeIsOld(lang: Lang): string {
  return pick(
    lang,
    'This was a while ago. If things have changed, start again.',
    'यह कुछ दिन पुरानी है। हाल बदल गया हो तो नए सिरे से शुरू करें।',
    'Yeh kuch din purani hai. Haal badal gaya ho toh naye sire se shuru karein.',
  );
}

// The Care chat tab.

export function whoIsUnwell(lang: Lang): string {
  return pick(lang, 'Who is unwell?', 'किसकी तबीयत ठीक नहीं है?', 'Kiski tabiyat theek nahi hai?');
}

export function tapAFace(lang: Lang): string {
  return pick(lang, 'Tap a face to start talking.', 'बात शुरू करने के लिए चेहरे पर टैप करें।', 'Baat shuru karne ke liye chehre par tap karein.');
}

/** What a screen reader says a tap on a face does. */
export function startsAChat(lang: Lang): string {
  return pick(lang, 'Starts a care chat about them.', 'इनके बारे में बातचीत शुरू होगी।', 'Inke baare mein baatcheet shuru hogi.');
}

export function nobodyYet(lang: Lang): string {
  return pick(lang, 'Nobody added yet', 'अभी कोई नहीं जोड़ा', 'Abhi koi nahi joda');
}

export function nobodyYetBody(lang: Lang): string {
  return pick(
    lang,
    'Add the person you look after, and Sukoon can ask how they feel.',
    'जिनका ध्यान रखते हैं, उन्हें जोड़ें। फिर सुकून उनका हाल पूछेगा।',
    'Jinka dhyan rakhte hain, unhe jodein. Phir Sukoon unka haal poochhega.',
  );
}

/** The same place when there is family saved, but nobody a check-in can be about. */
export function addSomeoneYouLookAfter(lang: Lang): string {
  return pick(lang, 'Add someone you look after', 'जिनका ध्यान रखते हैं, उन्हें जोड़ें', 'Jinka dhyan rakhte hain, unhe jodein');
}

export function thenSukoonAsks(lang: Lang): string {
  return pick(lang, 'Sukoon can then ask how they feel.', 'फिर सुकून उनका हाल पूछेगा।', 'Phir Sukoon unka haal poochhega.');
}

export function addSomeone(lang: Lang): string {
  return pick(lang, 'Add a family member', 'परिवार का सदस्य जोड़ें', 'Parivaar ka sadasya jodein');
}

export function familyDidNotOpen(lang: Lang): string {
  return pick(lang, 'We could not open your family list.', 'परिवार की सूची नहीं खुल पाई।', 'Parivaar ki list nahi khul payi.');
}

export function addPrescription(lang: Lang): string {
  return pick(lang, 'Add a prescription', 'पर्ची जोड़ें', 'Parchi jodein');
}

export function addPrescriptionHint(lang: Lang): string {
  return pick(lang, 'From a past doctor visit', 'पहले डॉक्टर ने जो पर्ची दी थी', 'Pehle doctor ne jo parchi di thi');
}
