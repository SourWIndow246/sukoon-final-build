// The words of reading a prescription photo with AI, in the app's language.

import type { Lang } from '../domain/types';
import { say } from '../i18n/say';

export const rxCopy = (lang: Lang) => ({
  read: say(lang, 'Read this prescription', 'पर्ची पढ़वाएँ', 'Parchi padhwayein'),
  reading: say(lang, 'Reading…', 'पढ़ रहे हैं…', 'Padh rahe hain…'),
  check: say(lang, 'Check what was read before you save.', 'सेव करने से पहले एक बार जाँच लें।', 'Save karne se pehle ek baar check kar lein.'),
  /** Stays under each field the reading filled in, until the person changes it. */
  fromPhoto: say(lang, 'Read from the photo. Please check it.', 'फ़ोटो से पढ़ा गया है। कृपया जाँच लें।', 'Photo se padha gaya hai. Please check kar lein.'),
  failed: say(lang, 'It could not be read. You can type it in.', 'पढ़ा नहीं जा सका। आप खुद लिख सकते हैं।', 'Padha nahi ja saka. Aap khud likh sakte hain.'),
  /** Today's free readings are used up. */
  resting: say(lang, 'Reading photos is resting until tomorrow. You can type it in.', 'आज फ़ोटो पढ़ना बंद है, कल फिर होगा। आप खुद लिख सकते हैं।', 'Aaj photo padhna band hai, kal phir hoga. Aap khud likh sakte hain.'),
  consentTitle: say(lang, 'Read prescriptions with AI?', 'AI से पर्ची पढ़वाएँ?', 'AI se parchi padhwayein?'),
  allow: say(lang, 'Allow', 'हाँ, इजाज़त है', 'Haan, ijazat hai'),
  notNow: say(lang, 'I’ll type it this time', 'इस बार खुद लिखना है', 'Is baar khud likhna hai'),
});

/** What sending the photo means. It promises only what Sukoon itself does. */
export const rxConsentBody = (lang: Lang) =>
  say(
    lang,
    "To read the prescription, Sukoon sends the photo to an AI service called Groq. Prescriptions often show the patient's name and the doctor's. Sukoon keeps nothing on its server. You can change this in Settings.",
    'पर्ची पढ़ने के लिए सुकून उसकी फ़ोटो Groq नाम की AI सेवा को भेजता है। पर्ची पर अक्सर मरीज़ और डॉक्टर का नाम होता है। सुकून अपने सर्वर पर कुछ नहीं रखता। आप इसे सेटिंग्स में बदल सकते हैं।',
    'Parchi padhne ke liye Sukoon uski photo Groq naam ki AI service ko bhejta hai. Parchi par aksar mareez aur doctor ka naam hota hai. Sukoon apne server par kuch nahi rakhta. Aap ise Settings mein badal sakte hain.',
  );

/** The switch in Settings. */
export const rxSetting = (lang: Lang) => say(lang, 'Read prescriptions with AI', 'AI से पर्ची पढ़वाना', 'AI se parchi padhwana');
export const rxSettingHint = (lang: Lang) =>
  say(
    lang,
    'Sends a prescription photo to an AI service called Groq to fill in the form. You check it before saving.',
    'फ़ॉर्म भरने के लिए पर्ची की फ़ोटो Groq नाम की AI सेवा को भेजता है। सेव करने से पहले आप उसे जाँचते हैं।',
    'Form bharne ke liye parchi ki photo Groq naam ki AI service ko bhejta hai. Save karne se pehle aap use check karte hain.',
  );

// The same in English, for a screen that does not pass a language yet.
export const RX_CONSENT_BODY = rxConsentBody('English');
export const RX_SETTING = rxSetting('English');
export const RX_SETTING_HINT = rxSettingHint('English');
