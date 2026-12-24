// The language chosen on this phone. It is kept in SecureStore, like the disclaimer, because the
// first screens and the error screen need it when no account's database is open. It says nothing
// about anyone's health.

import * as SecureStore from 'expo-secure-store';

import type { Lang } from '../domain/types';
import { isLang } from './say';

const LANGUAGE_KEY = 'appLanguage';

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
