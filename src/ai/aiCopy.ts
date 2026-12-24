// Words that tell the person a reply came from an AI, and the question asked before anything is sent.
// The ones in capitals are the fixed English lines that the product requires word for word; the
// functions give the same in the person's language.

import { say } from '../i18n/say';
import type { Lang } from '../domain/types';

/** The tag on every result the AI gave. */
export const AI_RESULT_TAG = 'AI suggestion — not a medical assessment';

/** The banner at the top of an AI chat. */
export const AI_BANNER = 'Smart chat by AI — not a doctor';

/** The banner again in the person's language, shown beneath the English one. English needs none. */
export function aiNote(lang: Lang): string | null {
  return say<string | null>(lang, null, 'AI से बातचीत — डॉक्टर नहीं', 'AI se baatcheet — doctor nahi');
}

/** The chat's notice once the account has used today's smart-chat replies. */
export function aiResting(lang: Lang): string {
  return say(
    lang,
    'Smart chat is resting until tomorrow. You can carry on with the practice chat.',
    'आज की स्मार्ट चैट पूरी हो गई। अभ्यास चैट से आगे बढ़ें या कल फिर आएँ।',
    'Aaj ki smart chat poori ho gayi. Practice chat se aage badhein ya kal phir aayein.',
  );
}

export function aiCarryOn(lang: Lang): string {
  return say(lang, 'Carry on with practice chat', 'अभ्यास चैट से आगे बढ़ें', 'Practice chat se aage badhein');
}

/** Opens the email app to report the latest AI reply (Google Play asks for a way to flag AI text). */
export function aiReport(lang: Lang): string {
  return say(lang, 'Report a reply', 'जवाब की शिकायत करें', 'Jawab ki shikayat karein');
}

/** The question the first smart chat asks, before anything is sent anywhere. */
export function aiConsentTitle(lang: Lang): string {
  return say(lang, "Use Sukoon's smart chat?", 'सुकून की स्मार्ट चैट इस्तेमाल करें?', 'Sukoon ki smart chat istemal karein?');
}

/**
 * What is sent and to whom: everything `AiEngine` puts in a request. The choice is one switch for the
 * whole account, so the words name no one member and say it covers everyone. Names in the family list
 * are taken out on the phone; a name that is not in the list cannot be known, so the person is asked
 * not to type one.
 */
export function aiConsentBody(lang: Lang = 'English'): string {
  return say(
    lang,
    "Smart chat understands replies in your own words. To do that, Sukoon sends the conversation and your family member's details (relation, age, gender, conditions, medicines, allergies, family history, the last check-in, and the weather if it is on) to an AI service called Groq. Names of people in your family list are taken out first; please don't type other names. This applies to everyone in your family; you can change it in Settings.",
    'स्मार्ट चैट आपके अपने शब्दों वाले जवाब समझती है। इसके लिए सुकून बातचीत और उस व्यक्ति की जानकारी (रिश्ता, उम्र, लिंग, बीमारियाँ, दवाएँ, एलर्जी, परिवार की बीमारियाँ, पिछली बातचीत, और चालू हो तो मौसम) Groq नाम की AI सेवा को भेजता है। आपकी परिवार सूची के नाम पहले हटा दिए जाते हैं; कृपया और किसी का नाम न लिखें। यह पूरे परिवार पर लागू होगा। इसे सेटिंग्स में बदल सकते हैं।',
    'Smart chat aapke apne shabdon wale jawab samajhti hai. Iske liye Sukoon baatcheet aur us vyakti ki jaankari (rishta, umar, gender, bimariyan, dawaiyan, allergy, parivaar ki bimariyan, pichhli baatcheet, aur chalu ho toh mausam) Groq naam ki AI service ko bhejta hai. Aapki parivaar list ke naam pehle hata diye jaate hain; kripya aur kisi ka naam na likhein. Yeh poore parivaar par laagu hoga. Ise Settings mein badal sakte hain.',
  );
}

export function aiConsentAllow(lang: Lang): string {
  return say(lang, 'Allow', 'हाँ, इजाज़त है', 'Haan, ijazat hai');
}

export function aiConsentDecline(lang: Lang): string {
  return say(lang, 'Use the practice chat', 'नहीं, अभ्यास चैट चलाएँ', 'Nahi, practice chat chalayein');
}

/** Under the button that declines: what the practice chat is. */
export function aiConsentDeclineNote(lang: Lang): string {
  return say(
    lang,
    'It stays on this phone and sends nothing to the AI.',
    'यह इसी फ़ोन पर रहती है, AI को कुछ नहीं भेजती।',
    'Yeh isi phone par rehti hai, AI ko kuch nahi bhejti.',
  );
}

// The English lines under their older names, for the screens that do not pass a language yet.
export const AI_RESTING = aiResting('English');
export const AI_CARRY_ON = aiCarryOn('English');
export const AI_REPORT = aiReport('English');
export const AI_CONSENT_TITLE = aiConsentTitle('English');
export const AI_CONSENT_ALLOW = aiConsentAllow('English');
export const AI_CONSENT_DECLINE = aiConsentDecline('English');
