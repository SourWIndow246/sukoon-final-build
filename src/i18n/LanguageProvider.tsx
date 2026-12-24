import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

import type { Lang } from '../domain/types';
import {
  readStoredLanguage,
  readUnsavedChoice,
  storeLanguage,
  storeUnsavedChoice,
  type UnsavedChoice,
} from './languageStore';
import { phoneLanguage } from './phoneLanguage';

/** The signed-in account, as LanguageSync describes it. */
type Account = {
  userId: string;
  /** Keeps a language in the account's settings. */
  save: (lang: Lang) => Promise<void>;
  /** Called the moment someone picks a language, before it is saved anywhere. */
  onPick: () => void;
};

type Language = {
  lang: Lang;
  /** Whether someone has chosen a language on this phone; until then it follows the phone's own. */
  chosen: boolean;
  setLang: (lang: Lang) => Promise<boolean>;
  restoreLang: (lang: Lang) => void;
  /** For LanguageSync: show a language and remember it on the phone, without it being anyone's new choice. */
  show: (lang: Lang) => void;
  /** For LanguageSync: save choices in this account from now on. Returns the way to stop. */
  join: (account: Account) => () => void;
  /** For LanguageSync: show and save the choice waiting for this account. Resolves to whether there was one. */
  saveWaiting: (account: Account) => Promise<boolean>;
};

/** Without a provider everything is in English and nothing is saved, so a test needs no wrapper. */
const ENGLISH_ONLY: Language = {
  lang: 'English',
  chosen: false,
  setLang: async () => true,
  restoreLang: () => undefined,
  show: () => undefined,
  join: () => () => undefined,
  saveWaiting: async () => false,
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
  const [waitingAtStart] = useState(readUnsavedChoice);
  const waiting = useRef<UnsavedChoice | null>(waitingAtStart);
  const joined = useRef<Account | null>(null);

  const show = useCallback((next: Lang) => {
    setState({ lang: next, chosen: true });
    void storeLanguage(next);
  }, []);

  /** Save a choice in the account. It is on the phone first, and stays there until the account has it. */
  const saveChoice = useCallback(async (choice: UnsavedChoice, account: Account | null) => {
    waiting.current = choice;
    await storeUnsavedChoice(choice);
    if (account === null || waiting.current !== choice) return; // nobody is signed in, or a newer choice took over
    await account.save(choice.lang);
    if (waiting.current !== choice) return;
    waiting.current = null;
    await storeUnsavedChoice(null);
  }, []);

  const setLang = useCallback(
    async (next: Lang) => {
      const account = joined.current;
      account?.onPick();
      show(next);
      try {
        await saveChoice({ lang: next, userId: account?.userId ?? null }, account);
        return true;
      } catch {
        return false; // it stays waiting, and is tried again when the account is next opened
      }
    },
    [saveChoice, show],
  );

  const restoreLang = useCallback(
    (next: Lang) => {
      show(next);
      if (waiting.current === null) return;
      waiting.current = null; // the backup's language is newer than a choice that never got saved
      void storeUnsavedChoice(null);
    },
    [show],
  );

  const join = useCallback((account: Account) => {
    joined.current = account;
    return () => {
      if (joined.current === account) joined.current = null;
    };
  }, []);

  const saveWaiting = useCallback(
    async (account: Account) => {
      const choice = waiting.current;
      if (choice === null) return false;
      if (choice.userId !== null && choice.userId !== account.userId) return false; // someone else's
      show(choice.lang);
      await saveChoice({ lang: choice.lang, userId: account.userId }, account);
      return true;
    },
    [saveChoice, show],
  );

  const value = useMemo<Language>(
    () => ({ lang, chosen, setLang, restoreLang, show, join, saveWaiting }),
    [lang, chosen, setLang, restoreLang, show, join, saveWaiting],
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
 * saved, so the screen can say so; it is then tried again the next time the account is opened. It
 * never throws, and the function never changes identity.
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
export function useLanguageSaving(): Pick<Language, 'show' | 'join' | 'saveWaiting'> {
  return useContext(LanguageContext);
}
