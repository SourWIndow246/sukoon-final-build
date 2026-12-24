// Every word of the first screens and of logging in, in the app's three languages. The disclaimer's own
// words are in consent.ts and settingsCopy.ts.

import type { Lang } from '../domain/types';
import { say } from '../i18n/say';

// The first screen, before anyone has chosen a language. It cannot know which one the person reads, so it
// asks in both scripts at once, and each choice speaks for itself.
export const CHOOSE_LANGUAGE = ['भाषा चुनें', 'Choose your language'] as const;

export const thisLanguage = (lang: Lang) =>
  say(
    lang,
    'Sukoon will speak to you in English.',
    'सुकून आपसे हिन्दी में बात करेगा।',
    'Sukoon aapse Hinglish mein baat karega.',
  );

export const changeLanguage = (lang: Lang) => say(lang, 'Change language', 'भाषा बदलें', 'Bhasha badlein');

// The disclaimer.
export const beforeYouStart = (lang: Lang) => say(lang, 'Before you start', 'शुरू करने से पहले', 'Shuru karne se pehle');
export const iUnderstand = (lang: Lang) => say(lang, 'I understand', 'ठीक है, समझ आ गया', 'Theek hai, samajh aa gaya');
export const consentNotSaved = (lang: Lang) =>
  say(
    lang,
    "Couldn't save that. Please try again.",
    'सेव नहीं हो पाया। फिर से कोशिश करें।',
    'Save nahi ho paya. Phir se koshish karein.',
  );

// Logging in.
export const logIn = (lang: Lang) => say(lang, 'Log in', 'लॉग इन करें', 'Log in karein');
export const chooseHow = (lang: Lang) =>
  say(
    lang,
    'Use your Google account, or get a code by email. No password needed.',
    'Google खाते से आएँ, या ईमेल पर कोड मँगाएँ। पासवर्ड नहीं चाहिए।',
    'Google account se aayein, ya email par code mangayein. Password nahi chahiye.',
  );
/** Why a family app asks for an account at all. A smart chat does send health details out, so it promises only what is true. */
export const whereRecordsAre = (lang: Lang) =>
  say(
    lang,
    "Your family's records are saved on this phone, not in your account.",
    'आपके परिवार की जानकारी इसी फ़ोन में सेव होती है, आपके खाते में नहीं।',
    'Aapke parivaar ki jaankari isi phone mein save hoti hai, aapke account mein nahi.',
  );
export const continueWithGoogle = (lang: Lang) =>
  say(lang, 'Continue with Google', 'Google से आगे बढ़ें', 'Google se aage badhein');
export const useEmail = (lang: Lang) => say(lang, 'Use email instead', 'ईमेल से आएँ', 'Email se aayein');
export const useGoogle = (lang: Lang) => say(lang, 'Use Google instead', 'Google से आएँ', 'Google se aayein');

export const enterEmail = (lang: Lang) =>
  say(
    lang,
    'Enter your email and we will send you a code. No password needed.',
    'अपना ईमेल लिखें, हम कोड भेजेंगे। पासवर्ड नहीं चाहिए।',
    'Apna email likhein, hum code bhejenge. Password nahi chahiye.',
  );
export const emailField = (lang: Lang) => say(lang, 'Email address', 'ईमेल', 'Email');
export const sendCode = (lang: Lang) => say(lang, 'Send code', 'कोड भेजें', 'Code bhejein');
export const haveCode = (lang: Lang) =>
  say(lang, 'I already have a code', 'मेरे पास कोड है', 'Mere paas code hai');

export const codeSentTo = (email: string, lang: Lang) =>
  say(
    lang,
    `We sent a code to ${email}. It can take a minute to arrive.`,
    `${email} पर कोड भेजा है। आने में एक मिनट लग सकता है।`,
    `${email} par code bheja hai. Aane mein ek minute lag sakta hai.`,
  );
export const codeField = (lang: Lang) => say(lang, 'Code from your email', 'ईमेल में आया कोड', 'Email mein aaya code');
export const newCode = (lang: Lang) => say(lang, 'Send a new code', 'नया कोड भेजें', 'Naya code bhejein');
/** On the same button while it waits, so a second tap does not end in "too many tries". */
export const newCodeIn = (seconds: number, lang: Lang) =>
  say(lang, `New code in ${seconds} s`, `नया कोड ${seconds} सेकंड में`, `Naya code ${seconds} second mein`);
export const newCodeSent = (lang: Lang) =>
  say(lang, 'We sent you a new code.', 'नया कोड भेज दिया।', 'Naya code bhej diya.');
export const otherEmail = (lang: Lang) => say(lang, 'Use a different email', 'दूसरा ईमेल लिखें', 'Doosra email likhein');

/** What can go wrong with the account. */
export type AuthProblemCode =
  | 'noSignal'
  | 'tooMany'
  | 'badEmail'
  | 'shortCode'
  | 'wrongCode'
  | 'sendFailed'
  | 'verifyFailed'
  | 'noGoogleAccount'
  | 'googleFailed'
  | 'notSetUp'
  | 'deleteFailed'
  | 'logInAgain';

export function authProblemText(code: AuthProblemCode, lang: Lang): string {
  switch (code) {
    case 'noSignal':
      return say(
        lang,
        "Couldn't reach the server. Check your internet and try again.",
        'इंटरनेट नहीं मिला। जाँच कर फिर कोशिश करें।',
        'Internet nahi mila. Check karke phir koshish karein.',
      );
    case 'tooMany':
      return say(
        lang,
        'Too many tries. Please wait a minute, then try again.',
        'बहुत बार कोशिश हो गई। एक मिनट रुककर फिर करें।',
        'Bahut baar koshish ho gayi. Ek minute rukkar phir karein.',
      );
    case 'badEmail':
      return say(
        lang,
        "That email doesn't look right. Check it and try again.",
        'यह ईमेल सही नहीं लगता। फिर से देखें।',
        'Yeh email sahi nahi lagta. Phir se dekhein.',
      );
    case 'shortCode':
      return say(lang, 'Enter the full code from your email.', 'ईमेल में आया पूरा कोड लिखें।', 'Email mein aaya poora code likhein.');
    case 'wrongCode':
      return say(
        lang,
        "That code didn't work. Check it, or ask for a new one.",
        'यह कोड नहीं चला। फिर से देखें या नया कोड मँगाएँ।',
        'Yeh code nahi chala. Phir se dekhein ya naya code mangayein.',
      );
    case 'sendFailed':
      return say(
        lang,
        "Couldn't send the code. Please try again.",
        'कोड नहीं भेजा जा सका। फिर से कोशिश करें।',
        'Code nahi bheja ja saka. Phir se koshish karein.',
      );
    case 'verifyFailed':
      return say(
        lang,
        "Couldn't log you in. Please try again.",
        'लॉग इन नहीं हो पाया। फिर से कोशिश करें।',
        'Log in nahi ho paya. Phir se koshish karein.',
      );
    case 'noGoogleAccount':
      return say(
        lang,
        "There's no Google account on this phone. Add one in your phone's Settings, or use email instead.",
        'इस फ़ोन में Google खाता नहीं है। फ़ोन की सेटिंग में जोड़ें या ईमेल से आएँ।',
        'Is phone mein Google account nahi hai. Phone ki setting mein jodein ya email se aayein.',
      );
    case 'googleFailed':
      return say(
        lang,
        "Couldn't log in with Google. Please try again, or use email instead.",
        'Google से नहीं हो पाया। फिर कोशिश करें या ईमेल से आएँ।',
        'Google se nahi ho paya. Phir koshish karein ya email se aayein.',
      );
    case 'notSetUp':
      return say(
        lang,
        'Logging in is not available in this version of Sukoon.',
        'सुकून के इस वर्ज़न में लॉग इन उपलब्ध नहीं है।',
        'Sukoon ke is version mein log in uplabdh nahi hai.',
      );
    // Settings knows these two, and the first of all, by their English words (deleteProblem in settingsCopy).
    case 'deleteFailed':
      return say(
        lang,
        "Couldn't delete your account. Please try again.",
        'खाता नहीं हटा। फिर से कोशिश करें।',
        'Account nahi hata. Phir se koshish karein.',
      );
    case 'logInAgain':
      return say(
        lang,
        'Please log out and sign in again, then delete your account.',
        'लॉग आउट करके फिर से लॉग इन करें, फिर खाता हटाएँ।',
        'Log out karke phir se log in karein, phir account hatayein.',
      );
  }
}

/** What went wrong, in the app's language, whatever was thrown. */
export function authProblemWords(error: unknown, lang: Lang): string {
  if (error instanceof AuthProblem) return authProblemText(error.code, lang);
  return say(
    lang,
    'Something went wrong. Please try again.',
    'कुछ गड़बड़ हुई। फिर से कोशिश करें।',
    'Kuch gadbad hui. Phir se koshish karein.',
  );
}

/** Thrown by the session. The screen says it in its own language; `message` is the English. */
export class AuthProblem extends Error {
  constructor(readonly code: AuthProblemCode) {
    super(authProblemText(code, 'English'));
    this.name = 'AuthProblem';
  }
}
