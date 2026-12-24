// The words Settings says itself, in one place.

import type { Lang } from '../domain/types';
import { say } from '../i18n/say';

export const SETTINGS_TITLE = 'Settings';

export const APPEARANCE = 'Appearance';
export const EASY_READING = 'Easy reading';
export const EASY_READING_HINT = 'Bigger, bolder text that is easier to read.';
export const WEATHER = 'Use local weather';
export const WEATHER_HINT =
  "Sukoon checks your area's weather when a chat starts. Only an approximate location is used.";
export const LOCATION_REFUSED = "Location is off for Sukoon. You can allow it in your phone's settings.";
export const SMART_CHAT = 'Smart chat (AI)';
export const SMART_CHAT_HINT =
  "Uses an AI service called Groq to understand free replies. Sends the conversation and health details, not the name. Needs internet.";
export const languageTitle = (lang: Lang) => say(lang, 'Language', 'भाषा', 'Bhasha');
export const languageHint = (lang: Lang) =>
  say(
    lang,
    'Sukoon speaks this language, and new chats start in it.',
    'सुकून इसी भाषा में बात करता है, और नई बातचीत इसी में शुरू होती है।',
    'Sukoon isi bhasha mein baat karta hai, aur nayi baatcheet isi mein shuru hoti hai.',
  );
export const ABOUT = 'About Sukoon';

export const SIGN_OUT = 'Log out';
export const SIGN_OUT_QUESTION = "Log out of Sukoon? Your family's data stays on this phone.";
export const SIGN_OUT_YES = 'Yes, log out';
export const SIGN_OUT_NO = 'No, stay logged in';
export const SIGN_OUT_FAILED = "Couldn't log out. Please try again.";

export const SAVE_FAILED = 'Could not save your choice. Please try again.';

export const ACCOUNT = 'Your account';
export const PRIVACY_POLICY = 'Privacy policy';
export const DELETE_ACCOUNT = 'Delete my account';
export const DELETE_ACCOUNT_TITLE = 'Delete your account?';
export const DELETE_ACCOUNT_BODY =
  'This deletes your Sukoon account and everything Sukoon keeps on this phone: your family, check-ins, prescriptions and photos. It cannot be undone. Make a backup first if you want to keep anything.';
/** The word to type, and the field's name for a screen reader. */
export const DELETE_WORD = 'DELETE';
export const DELETE_WORD_LABEL = 'Type DELETE to confirm';
export const DELETE_CONFIRM = 'Delete everything';
export const KEEP_ACCOUNT = 'Keep my account';
