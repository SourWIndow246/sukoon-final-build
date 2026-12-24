// The words the result screen itself says, not the engine's: card titles, the red actions, what to
// take along. They follow the language the chat was in, as the engine's own words do, so a result
// reads in one language from top to bottom. The messages for a result that cannot be shown have no
// chat to take a language from, so they follow the app's.

import type { Lang, Light } from '../domain/types';
import { pick } from '../i18n/say';

export function whyTitle(lang: Lang = 'English'): string {
  return pick(lang, 'Why', 'क्यों', 'Kyon');
}

export function watchForTitle(lang: Lang = 'English'): string {
  return pick(lang, 'Watch for', 'इन बातों पर नज़र रखें', 'In baaton par nazar rakhein');
}

export function howToWatchTitle(lang: Lang = 'English'): string {
  return pick(lang, 'How to watch', 'कैसे नज़र रखें', 'Kaise nazar rakhein');
}

export function whoToSeeTitle(lang: Lang = 'English'): string {
  return pick(lang, 'Who to see', 'किसे दिखाएँ', 'Kise dikhayein');
}

export function takeAlongTitle(lang: Lang = 'English'): string {
  return pick(lang, 'What to take along', 'साथ क्या ले जाएँ', 'Saath kya le jaayein');
}

/** At home the engine's steps are home care; for yellow and red they are simply what to do. */
export function doTitle(light: Light, lang: Lang = 'English'): string {
  return light === 'green'
    ? pick(lang, 'What to do at home', 'घर पर क्या करें', 'Ghar par kya karein')
    : pick(lang, 'What to do', 'क्या करें', 'Kya karein');
}

/** What to bring when going to hospital. The screen's own short list. */
export function takeAlongItems(lang: Lang = 'English'): readonly string[] {
  return pick(
    lang,
    ['Your medicine list', 'Any reports you have', 'Someone to go with you'],
    ['आपकी दवाओं की सूची', 'आपके पास जो भी रिपोर्ट हों', 'कोई साथ जाने वाला'],
    ['Aapki dawaon ki list', 'Aapke paas jo bhi reports hon', 'Koi saath jaane wala'],
  );
}

export function call112(lang: Lang = 'English'): string {
  return pick(lang, 'Call 112', '112 पर कॉल करें', '112 par call karein');
}

export function nearestEmergency(lang: Lang = 'English'): string {
  return pick(lang, 'Nearest emergency department', 'सबसे पास की इमरजेंसी देखें', 'Sabse paas ki emergency dekhein');
}

/** On a screen that has gone wrong, where nobody knows how the person is. */
export function emergencyCall(lang: Lang = 'English'): string {
  return pick(lang, 'In an emergency, call 112', 'इमरजेंसी में 112 पर कॉल करें', 'Emergency mein 112 par call karein');
}

/** Shown when the phone would not open the dialler, so the person knows to do it by hand. */
export function callFailed(lang: Lang = 'English'): string {
  return pick(lang, 'Please dial 112 on your phone.', 'कृपया अपने फ़ोन से 112 डायल करें।', 'Kripya apne phone se 112 dial karein.');
}

/** Shown when the phone would not open Maps. */
export function nearestFailed(lang: Lang = 'English'): string {
  return pick(
    lang,
    'Please open Maps and search for the nearest hospital.',
    'कृपया Maps खोलें और सबसे पास का अस्पताल खोजें।',
    'Kripya Maps kholein aur sabse paas ka hospital dhoondhein.',
  );
}

/** One name for the doctor's PDF everywhere: this button, the one in History, and the title of the share sheet. */
export function shareWithDoctor(lang: Lang = 'English'): string {
  return pick(lang, 'Share with your doctor', 'अपने डॉक्टर को भेजें', 'Apne doctor ko bhejein');
}

/** Under that button: what it makes, and that the person chooses where it goes. */
export function shareWithDoctorHint(lang: Lang = 'English'): string {
  return pick(
    lang,
    'Makes a report with their health details and every check-in. You choose who gets it.',
    'इनकी सेहत की जानकारी और हर बातचीत की रिपोर्ट बनती है। किसे भेजनी है, आप चुनते हैं।',
    'Inki sehat ki jaankari aur har baatcheet ki report banti hai. Kise bhejni hai, aap chunte hain.',
  );
}

export function deleteThisCheckin(lang: Lang = 'English'): string {
  return pick(lang, 'Delete this check-in', 'यह बातचीत हटाएँ', 'Yeh baatcheet hatayein');
}

export function resultFor(name: string, lang: Lang = 'English'): string {
  return pick(lang, `Result for ${name}`, `${name} का नतीजा`, `${name} ka nateeja`);
}

/** The check-in was deleted, or its person is no longer on this phone. */
export function missingResult(lang: Lang): string {
  return pick(lang, 'This check-in is no longer on this phone.', 'यह बातचीत अब इस फ़ोन पर नहीं है।', 'Yeh baatcheet ab is phone par nahi hai.');
}

export function unfinishedResult(lang: Lang): string {
  return pick(
    lang,
    'This check-in is not finished, so there is no result yet.',
    'यह बातचीत पूरी नहीं हुई, इसलिए अभी नतीजा नहीं है।',
    'Yeh baatcheet poori nahi hui, isliye abhi nateeja nahi hai.',
  );
}

export function finishChat(lang: Lang): string {
  return pick(lang, 'Finish the chat', 'बातचीत पूरी करें', 'Baatcheet poori karein');
}

export function resultLoadFailed(lang: Lang): string {
  return pick(lang, 'This result could not open.', 'नतीजा नहीं खुल पाया।', 'Nateeja nahi khul paya.');
}

export function backLabel(lang: Lang): string {
  return pick(lang, 'Back', 'वापस', 'Wapas');
}

export function tryAgain(lang: Lang): string {
  return pick(lang, 'Try again', 'फिर से कोशिश करें', 'Phir se koshish karein');
}

// The old English-only words of the four above. They go once ResultScreen takes the app's language.
export const MISSING = "We couldn't find this check-in.";
export const UNFINISHED = "This check-in isn't finished yet.";
export const CONTINUE_CHAT = 'Continue the chat';
export const LOAD_FAILED = 'Sorry, this result could not open.';
