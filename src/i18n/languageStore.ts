// The language chosen on this phone. It is kept in SecureStore, like the disclaimer, because the
// first screens and the error screen need it when no account's database is open. It says nothing
// about anyone's health.

import * as SecureStore from 'expo-secure-store';

import type { Lang } from '../domain/types';
import { isLang } from './say';

const LANGUAGE_KEY = 'appLanguage';
const UNSAVED_KEY = 'appLanguageUnsaved';

/** The saved choice, or null when nobody has chosen or it cannot be read. Read at once, so the first screen is right. */
export function readStoredLanguage(): Lang | null {
  try {
    const saved = SecureStore.getItem(LANGUAGE_KEY);
    return isLang(saved) ? saved : null;
  } catch {
    return null;
  }
}

/** Remember the choice. A phone that cannot save it still shows it until the app closes. */
export async function storeLanguage(lang: Lang): Promise<void> {
  try {
    await SecureStore.setItemAsync(LANGUAGE_KEY, lang);
  } catch {
    // The account's own settings keep it too, once someone is signed in.
  }
}

/** A language someone picked that is not in an account's settings yet. */
export type UnsavedChoice = {
  lang: Lang;
  /** Whose settings it is for, or null when it was picked before anyone signed in. */
  userId: string | null;
};

/**
 * The choice still waiting to be saved in an account, or null. It is kept on the phone because Android
 * can close the app while the person is in their mail app fetching the sign-in code.
 */
export function readUnsavedChoice(): UnsavedChoice | null {
  try {
    const { lang, userId } = JSON.parse(SecureStore.getItem(UNSAVED_KEY) ?? '{}') as Partial<UnsavedChoice>;
    return isLang(lang) ? { lang, userId: typeof userId === 'string' ? userId : null } : null;
  } catch {
    return null;
  }
}

/** Remember the waiting choice, or forget it (null) once an account has it. */
export async function storeUnsavedChoice(choice: UnsavedChoice | null): Promise<void> {
  try {
    if (choice === null) await SecureStore.deleteItemAsync(UNSAVED_KEY);
    else await SecureStore.setItemAsync(UNSAVED_KEY, JSON.stringify(choice));
  } catch {
    // The app still holds it until it closes.
  }
}
