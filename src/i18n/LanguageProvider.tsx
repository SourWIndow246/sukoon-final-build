import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

import type { Lang } from '../domain/types';
import { readStoredLanguage, storeLanguage } from './languageStore';
import { phoneLanguage } from './phoneLanguage';

/** Keeps a choice in the signed-in account's settings. LanguageSync supplies it. */
type SaveToAccount = (lang: Lang) => Promise<void>;

type Language = {
  lang: Lang;
  /** Whether someone has chosen a language on this phone; until then it follows the phone's own. */
  chosen: boolean;
  setLang: (lang: Lang) => Promise<boolean>;
  restoreLang: (lang: Lang) => void;
  /** For LanguageSync: where choices are saved while an account is open. Returns the way to stop. */
  saveWith: (save: SaveToAccount) => () => void;
  /** For LanguageSync: the choice made since the app opened that no account has saved yet, once. */
  takeUnsaved: () => Lang | null;
};

/** Without a provider everything is in English and nothing is saved, so a test needs no wrapper. */
const ENGLISH_ONLY: Language = {
  lang: 'English',
  chosen: false,
  setLang: async () => true,
  restoreLang: () => undefined,
  saveWith: () => () => undefined,
  takeUnsaved: () => null,
};

const LanguageContext = createContext<Language>(ENGLISH_ONLY);

type LanguageProviderProps = {
  children: ReactNode;
  /** Starting language, for tests. The app starts in the one chosen on this phone, else the phone's own. */
  initialLang?: Lang;
};

/** Holds the language of the whole app. It sits above sign-in and the database, like ThemeProvider. */
export function LanguageProvider({ children, initialLang }: LanguageProviderProps) {
  const [{ lang, chosen }, setState] = useState(() => {
    const stored = initialLang ?? readStoredLanguage();
    return { lang: stored ?? phoneLanguage(), chosen: stored !== null };
  });
  const unsaved = useRef<Lang | null>(null);
  const saver = useRef<SaveToAccount | null>(null);

  const restoreLang = useCallback((next: Lang) => {
    setState({ lang: next, chosen: true });
    void storeLanguage(next);
  }, []);

  const setLang = useCallback(
    async (next: Lang) => {
      restoreLang(next);
      if (saver.current === null) {
        unsaved.current = next; // nobody is signed in yet: LanguageSync saves it when they are
        return true;
      }
      try {
        await saver.current(next);
        return true;
      } catch {
        return false;
      }
    },
    [restoreLang],
  );

  const saveWith = useCallback((save: SaveToAccount) => {
    saver.current = save;
    return () => {
      if (saver.current === save) saver.current = null;
    };
  }, []);

  const takeUnsaved = useCallback(() => {
    const waiting = unsaved.current;
    unsaved.current = null;
    return waiting;
  }, []);

  const value = useMemo<Language>(
    () => ({ lang, chosen, setLang, restoreLang, saveWith, takeUnsaved }),
    [lang, chosen, setLang, restoreLang, saveWith, takeUnsaved],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** The language the app speaks now. */
export function useLang(): Lang {
  return useContext(LanguageContext).lang;
}

/** Whether anyone has chosen a language on this phone, for the first screen that asks. */
export function useLangChosen(): boolean {
  return useContext(LanguageContext).chosen;
}

/**
 * Change the language of the whole app. It shows at once and is saved on this phone and, when
 * someone is signed in, in their settings. Resolves to false when their settings could not be
 * saved, so the screen can say so; it never throws. The function never changes identity.
 */
export function useSetLang(): (lang: Lang) => Promise<boolean> {
  return useContext(LanguageContext).setLang;
}

/**
 * Put a saved language in place without saving it to the account again: after a backup is restored,
 * which brings its own language setting. The function never changes identity.
 */
export function useRestoreLang(): (lang: Lang) => void {
  return useContext(LanguageContext).restoreLang;
}

/** What LanguageSync needs from the provider. Screens use the hooks above. */
export function useLanguageSaving(): Pick<Language, 'saveWith' | 'takeUnsaved'> {
  return useContext(LanguageContext);
}
