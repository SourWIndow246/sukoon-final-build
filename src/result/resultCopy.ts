// The words the result screen itself says, not the engine's: card titles, the red actions, what to
// take along. They follow the language the chat was in, as the engine's own words do, so a result
// reads in one language from top to bottom. The messages for a result that cannot be shown have no
// chat to take a language from, and stay in English.

import { pick } from '../domain/language';
import type { Lang, Light } from '../domain/types';

export function whyTitle(lang: Lang = 'English'): string {
  return pick(lang, 'Why', 'क्यों', 'Kyon');
}

export function watchForTitle(lang: Lang = 'English'): string {
  return pick(lang, 'Watch for', 'इन पर ध्यान दें', 'In par dhyan dein');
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
  return pick(lang, 'Nearest emergency department', 'सबसे पास का इमरजेंसी विभाग', 'Sabse paas ka emergency vibhag');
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

export function exportForDoctor(lang: Lang = 'English'): string {
  return pick(lang, 'Export for your doctor', 'डॉक्टर के लिए सहेजें', 'Doctor ke liye save karein');
}

export function resultFor(name: string, lang: Lang = 'English'): string {
  return pick(lang, `Result for ${name}`, `${name} का नतीजा`, `${name} ka nateeja`);
}

export const MISSING = "We couldn't find this check-in.";
export const UNFINISHED = "This check-in isn't finished yet.";
export const CONTINUE_CHAT = 'Continue the chat';
export const LOAD_FAILED = 'Sorry, this result could not open.';
