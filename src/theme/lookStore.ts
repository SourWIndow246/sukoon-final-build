// The look and text size last shown on this phone, kept in SecureStore like the language, so the app
// starts in them before any account's database is open. It says nothing about anyone's health. The
// account's own choice still has the last word once it has been read (ThemeSync).

import * as SecureStore from 'expo-secure-store';

import { DEFAULT_THEME_MODE, isThemeMode, type ThemeMode } from './ThemeProvider';

const LOOK_KEY = 'appLook';

export type Look = { mode: ThemeMode; easyReading: boolean };

/** The look to start in: the one kept, else the default. Read at once, so the first screen is right. */
export function readStoredLook(): Look {
  try {
    const { mode, easyReading } = JSON.parse(SecureStore.getItem(LOOK_KEY) ?? '{}') as Partial<Look>;
    return { mode: isThemeMode(mode) ? mode : DEFAULT_THEME_MODE, easyReading: easyReading === true };
  } catch {
    return { mode: DEFAULT_THEME_MODE, easyReading: false };
  }
}

/** Remember what is showing. A phone that cannot save it only starts dark next time. */
export async function storeLook(look: Look): Promise<void> {
  try {
    await SecureStore.setItemAsync(LOOK_KEY, JSON.stringify(look));
  } catch {
    // Nothing more to do.
  }
}
