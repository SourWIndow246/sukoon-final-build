// The words of "What did the doctor say?". On the result screen they follow the chat's language;
// the History line follows the app's language, and the PDF is always in English.

import type { DoctorVerdict } from '../db/checkins';
import type { Lang } from '../domain/types';
import { pick } from '../i18n/say';

export function askDoctor(lang: Lang = 'English'): string {
  return pick(lang, 'What did the doctor say?', 'डॉक्टर ने क्या कहा?', 'Doctor ne kya kaha?');
}

export function doctorSheetHint(lang: Lang = 'English'): string {
  return pick(
    lang,
    'This helps you and the next doctor see the whole story. It stays on this phone.',
    'इससे आपको और अगले डॉक्टर को पूरी बात पता चलेगी। यह इसी फ़ोन पर रहता है।',
    'Isse aapko aur agle doctor ko poori baat pata chalegi. Yeh isi phone par rehta hai.',
  );
}

export function doctorNote(lang: Lang = 'English'): string {
  return pick(lang, 'Anything the doctor said, in your words', 'डॉक्टर ने जो कहा, अपने शब्दों में', 'Doctor ne jo kaha, apne shabdon mein');
}

export function doctorSave(lang: Lang = 'English'): string {
  return pick(lang, 'Save', 'सहेजें', 'Save karein');
}

export function doctorCancel(lang: Lang = 'English'): string {
  return pick(lang, 'Cancel', 'रद्द करें', 'Cancel karein');
}

export function doctorClose(lang: Lang = 'English'): string {
  return pick(lang, 'Close', 'बंद करें', 'Band karein');
}

export function doctorSaved(lang: Lang = 'English'): string {
  return pick(lang, 'Saved', 'सेव हो गया', 'Save ho gaya');
}

export function doctorSaveFailed(lang: Lang = 'English'): string {
  return pick(lang, "Couldn't save that. Please try again.", 'सहेज नहीं पाए। कृपया फिर से कोशिश करें।', 'Save nahi ho paaya. Kripya phir se koshish karein.');
}

export const DOCTOR_PDF_HEADING = 'What the doctor said';

export const VERDICTS: DoctorVerdict[] = ['agreed', 'more', 'less', 'none'];

export function verdictLabel(verdict: DoctorVerdict, lang: Lang = 'English'): string {
  switch (verdict) {
    case 'agreed':
      return pick(lang, 'Agreed with Sukoon', 'सुकून की बात सही बताई', 'Sukoon ki baat sahi batayi');
    case 'more':
      return pick(lang, 'More serious than Sukoon said', 'सुकून से ज़्यादा गंभीर बताया', 'Sukoon se zyada gambhir bataya');
    case 'less':
      return pick(lang, 'Less serious than Sukoon said', 'सुकून से कम गंभीर बताया', 'Sukoon se kam gambhir bataya');
    case 'none':
      return pick(lang, "Didn't see a doctor", 'डॉक्टर को नहीं दिखाया', 'Doctor ko nahi dikhaya');
  }
}

/**
 * The button once there is an answer: "Doctor said: Agreed with Sukoon · Change". Nobody said anything
 * when no doctor was seen, so that answer has words of its own.
 */
export function doctorSaid(verdict: DoctorVerdict, lang: Lang = 'English'): string {
  if (verdict === 'none') {
    return pick(lang, 'No doctor visit yet. Change', 'अभी डॉक्टर को नहीं दिखाया। बदलें', 'Abhi doctor ko nahi dikhaya. Badlein');
  }
  const label = verdictLabel(verdict, lang);
  return pick(lang, `Doctor said: ${label} · Change`, `डॉक्टर ने कहा: ${label} · बदलें`, `Doctor ne kaha: ${label} · Badlein`);
}

/** The short line on a History row: "Doctor: agreed with Sukoon", or "No doctor visit". */
export function historyDoctorLine(verdict: DoctorVerdict, lang: Lang = 'English'): string {
  if (verdict === 'none') return pick(lang, 'No doctor visit', 'डॉक्टर को नहीं दिखाया', 'Doctor ko nahi dikhaya');
  const label = verdictLabel(verdict, lang);
  // "Sukoon" keeps its capital when the Hinglish label starts with it.
  const said = pick(lang, label.charAt(0).toLowerCase() + label.slice(1), label, label);
  return pick(lang, `Doctor: ${said}`, `डॉक्टर: ${said}`, `Doctor: ${said}`);
}
