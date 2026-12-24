// The words Settings says itself, in one place, each in the app's language.

import { DISCLAIMER } from '../auth/consent';
import type { Lang } from '../domain/types';
import { say } from '../i18n/say';
import type { ThemeMode } from '../theme/ThemeProvider';

export const settingsTitle = (lang: Lang) => say(lang, 'Settings', 'सेटिंग्स', 'Settings');

export const languageTitle = (lang: Lang) => say(lang, 'Language', 'भाषा', 'Bhasha');
export const languageHint = (lang: Lang) =>
  say(
    lang,
    'Sukoon speaks this language, and new chats start in it.',
    'सुकून इसी भाषा में बात करता है, और नई बातचीत इसी में शुरू होती है।',
    'Sukoon isi bhasha mein baat karta hai, aur nayi baatcheet isi mein shuru hoti hai.',
  );

export const lookTitle = (lang: Lang) => say(lang, 'Look and text size', 'रंग और अक्षर', 'Rang aur akshar');
export const lookName = (mode: ThemeMode, lang: Lang) =>
  ({
    dark: say(lang, 'Dark', 'गहरा', 'Dark'),
    light: say(lang, 'Light', 'हल्का', 'Light'),
    system: say(lang, 'Phone setting', 'फ़ोन जैसा', 'Phone jaisa'),
  })[mode];
export const easyReading = (lang: Lang) => say(lang, 'Easy reading', 'बड़े अक्षर', 'Bade akshar');
export const easyReadingHint = (lang: Lang) =>
  say(
    lang,
    'Bigger, bolder text and taller buttons on every screen.',
    'हर स्क्रीन पर बड़े, मोटे अक्षर और बड़े बटन।',
    'Har screen par bade, mote akshar aur bade button.',
  );

/** Beside each switch, so nobody has to know which side means on. */
export const onOff = (on: boolean, lang: Lang) => (on ? say(lang, 'On', 'चालू', 'Chalu') : say(lang, 'Off', 'बंद', 'Band'));

export const chatsTitle = (lang: Lang) =>
  say(lang, 'What care chats may use', 'बातचीत में क्या इस्तेमाल हो', 'Baatcheet mein kya istemal ho');
export const smartChat = (lang: Lang) => say(lang, 'Smart chat (AI)', 'स्मार्ट चैट (AI)', 'Smart chat (AI)');
export const smartChatHint = (lang: Lang) =>
  say(
    lang,
    'Understands replies in your own words. The conversation and health details go to an AI service called Groq. Names in your family list are taken out first. Needs internet.',
    'आपके अपने शब्दों वाले जवाब समझती है। बातचीत और सेहत की जानकारी Groq नाम की AI सेवा को जाती है। आपकी परिवार सूची के नाम पहले हटा दिए जाते हैं। इंटरनेट चाहिए।',
    'Aapke apne shabdon wale jawab samajhti hai. Baatcheet aur sehat ki jaankari Groq naam ki AI service ko jaati hai. Aapki parivaar list ke naam pehle hata diye jaate hain. Internet chahiye.',
  );
/** The same in English, for the test that no line about the AI names a service that is switched off. */
export const SMART_CHAT_HINT = smartChatHint('English');
export const weather = (lang: Lang) => say(lang, 'Use local weather', 'यहाँ का मौसम देखें', 'Yahan ka mausam dekhein');
export const weatherHint = (lang: Lang) =>
  say(
    lang,
    "Sukoon checks your area's weather when a chat starts. Only an approximate location is used.",
    'बातचीत शुरू होने पर सुकून आपके इलाके का मौसम देखता है। सिर्फ़ मोटे तौर पर जगह ली जाती है, सही पता नहीं।',
    'Baatcheet shuru hone par Sukoon aapke ilaake ka mausam dekhta hai. Sirf mote taur par jagah li jaati hai, sahi pata nahi.',
  );
export const locationRefused = (lang: Lang) =>
  say(
    lang,
    "Location is off for Sukoon. You can allow it in your phone's settings.",
    'सुकून के लिए लोकेशन बंद है। इसे फ़ोन की सेटिंग में चालू कर सकते हैं।',
    'Sukoon ke liye location band hai. Ise phone ki setting mein chalu kar sakte hain.',
  );
export const couldNotRead = (lang: Lang) =>
  say(
    lang,
    'Your choices could not be read just now.',
    'आपकी पसंद अभी पढ़ी नहीं जा सकी।',
    'Aapki pasand abhi padhi nahi ja saki.',
  );

export const sampleTitle = (lang: Lang) => say(lang, 'Sample family', 'नमूना परिवार', 'Sample family');
export const sampleHint = (lang: Lang) =>
  say(
    lang,
    'Eleven made-up people with a few past check-ins, for showing Sukoon to others. Your real family is never touched.',
    'ग्यारह बनाए हुए लोग और उनकी कुछ पुरानी बातचीत, दूसरों को सुकून दिखाने के लिए। आपके असली परिवार में कुछ नहीं बदलता।',
    'Gyarah banaye hue log aur unki kuch purani baatcheet, doosron ko Sukoon dikhane ke liye. Aapke asli parivaar mein kuch nahi badalta.',
  );
export const loadSample = (lang: Lang) => say(lang, 'Add the sample family', 'नमूना परिवार जोड़ें', 'Sample family jodein');
export const removeSample = (lang: Lang) => say(lang, 'Remove the sample family', 'नमूना परिवार हटाएँ', 'Sample family hatayein');
export const sampleLoaded = (lang: Lang) => say(lang, 'Sample family added.', 'नमूना परिवार जुड़ गया।', 'Sample family jud gaya.');
export const sampleRemoved = (lang: Lang) => say(lang, 'Sample family removed.', 'नमूना परिवार हट गया।', 'Sample family hat gaya.');
export const sampleFailed = (lang: Lang) =>
  say(
    lang,
    'The sample family could not be changed. Please try again.',
    'नमूना परिवार नहीं बदला। फिर से कोशिश करें।',
    'Sample family nahi badla. Phir se koshish karein.',
  );

export const aboutTitle = (lang: Lang) => say(lang, 'About Sukoon', 'सुकून के बारे में', 'Sukoon ke baare mein');
/** What was agreed to when the app first opened, word for word in English. */
export const disclaimer = (lang: Lang) =>
  say(
    lang,
    DISCLAIMER,
    'सुकून कोई मेडिकल उपकरण नहीं है और यह नहीं बताता कि बीमारी क्या है। हमेशा किसी योग्य डॉक्टर से सलाह लें। इमरजेंसी में 112 पर कॉल करें।',
    'Sukoon koi medical device nahi hai aur yeh nahi batata ki bimari kya hai. Hamesha kisi qualified doctor se salah lein. Emergency mein 112 par call karein.',
  );
export const privacyPolicy = (lang: Lang) => say(lang, 'Privacy policy', 'प्राइवेसी की जानकारी', 'Privacy ki jaankari');
export const opensBrowser = (lang: Lang) => say(lang, 'Opens in your browser', 'ब्राउज़र में खुलेगा', 'Browser mein khulega');
export const privacyFailed = (lang: Lang) =>
  say(
    lang,
    'The page could not be opened. Check your internet and try again.',
    'पेज नहीं खुला। इंटरनेट देखकर फिर से कोशिश करें।',
    'Page nahi khula. Internet dekhkar phir se koshish karein.',
  );

export const accountTitle = (lang: Lang) => say(lang, 'Your account', 'आपका खाता', 'Aapka account');
export const signOut = (lang: Lang) => say(lang, 'Log out', 'लॉग आउट', 'Log out');
export const signOutQuestion = (lang: Lang) =>
  say(
    lang,
    "Log out of Sukoon? Your family's data stays on this phone.",
    'सुकून से लॉग आउट करें? परिवार की जानकारी इसी फ़ोन पर रहेगी।',
    'Sukoon se log out karein? Parivaar ki jaankari isi phone par rahegi.',
  );
export const signOutYes = (lang: Lang) => say(lang, 'Yes, log out', 'हाँ, लॉग आउट करें', 'Haan, log out karein');
export const signOutNo = (lang: Lang) => say(lang, 'No, stay logged in', 'नहीं, रहने दें', 'Nahi, rehne dein');
export const signOutFailed = (lang: Lang) =>
  say(lang, "Couldn't log out. Please try again.", 'लॉग आउट नहीं हुआ। फिर से कोशिश करें।', 'Log out nahi hua. Phir se koshish karein.');

export const deleteAccount = (lang: Lang) => say(lang, 'Delete my account', 'मेरा खाता हटाएँ', 'Mera account hatayein');
export const deleteTitle = (lang: Lang) => say(lang, 'Delete your account?', 'खाता हटाएँ?', 'Account hatayein?');
export const deleteBody = (lang: Lang) =>
  say(
    lang,
    'This deletes your Sukoon account and everything Sukoon keeps on this phone: your family, check-ins, prescriptions and photos. It cannot be undone.',
    'आपका सुकून खाता और इस फ़ोन पर सुकून का रखा सब कुछ हट जाएगा: परिवार, बातचीत, पर्चियाँ और फ़ोटो। यह वापस नहीं आएगा।',
    'Aapka Sukoon account aur is phone par Sukoon ka rakha sab kuch hat jayega: parivaar, baatcheet, parchiyan aur photo. Yeh wapas nahi aayega.',
  );
export const deleteBackupFirst = (lang: Lang) =>
  say(
    lang,
    'If you want to keep anything, close this and make a backup first.',
    'कुछ रखना हो तो इसे बंद करके पहले बैकअप लें।',
    'Kuch rakhna ho toh ise band karke pehle backup lein.',
  );
export const deleteTypeWord = (lang: Lang) =>
  say(lang, 'Type DELETE to confirm', 'पक्का करने के लिए “हटाएँ” लिखें', 'Pakka karne ke liye HATAO likhein');
export const deleteConfirm = (lang: Lang) => say(lang, 'Delete everything', 'सब कुछ हटाएँ', 'Sab kuch hatayein');
export const keepAccount = (lang: Lang) => say(lang, 'Keep my account', 'खाता रहने दें', 'Account rehne dein');
const deleteFailed = (lang: Lang) =>
  say(
    lang,
    "Couldn't delete your account. Please try again.",
    'खाता नहीं हटा। फिर से कोशिश करें।',
    'Account nahi hata. Phir se koshish karein.',
  );
const deleteNoSignal = (lang: Lang) =>
  say(
    lang,
    "Couldn't reach the server. Check your internet and try again.",
    'सर्वर से बात नहीं हो पाई। इंटरनेट देखकर फिर से कोशिश करें।',
    'Server se baat nahi ho payi. Internet dekhkar phir se koshish karein.',
  );
const deleteSignInAgain = (lang: Lang) =>
  say(
    lang,
    'Please log out and sign in again, then delete your account.',
    'लॉग आउट करके फिर से साइन इन करें, फिर खाता हटाएँ।',
    'Log out karke phir se sign in karein, phir account hatayein.',
  );

/** Why the account was not deleted. The session says it in English; anything else it may say is the plain failure. */
export function deleteProblem(error: unknown, lang: Lang): string {
  const said = error instanceof Error ? error.message : '';
  return [deleteNoSignal, deleteSignInAgain].find((words) => words('English') === said)?.(lang) ?? deleteFailed(lang);
}
