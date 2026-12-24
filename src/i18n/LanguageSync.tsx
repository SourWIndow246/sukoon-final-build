import { useEffect } from 'react';

import { useDb } from '../db/DbProvider';
import { getSetting, setSetting } from '../db/settings';
import type { Lang } from '../domain/types';
import { useLanguageSaving, useRestoreLang } from './LanguageProvider';
import { readStoredLanguage } from './languageStore';
import { isLang } from './say';

/**
 * Joins the app's language to the signed-in account's settings, as ThemeSync does for the look.
 * When the account's database opens:
 * - a language picked just now, before signing in, wins and is saved for the account;
 * - else the account's saved language comes back;
 * - else the language showing stays, and one chosen on this phone earlier is saved for the account.
 *   (The look goes back to its default here; the language does not, because the person has just
 *   read the sign-in screen in it.)
 * While it is mounted every new choice is saved in the account too. Draws nothing.
 */
export function LanguageSync(): null {
  const db = useDb();
  const restoreLang = useRestoreLang();
  const { saveWith, takeUnsaved } = useLanguageSaving();

  useEffect(() => {
    let live = true;
    const save = (lang: Lang) => setSetting(db, 'language', lang);
    const stop = saveWith((lang) => {
      live = false; // a choice made while the saved one is still being read is the newer one
      return save(lang);
    });

    const settle = async () => {
      const picked = takeUnsaved();
      if (picked !== null) return save(picked);
      const saved = await getSetting(db, 'language');
      if (!live) return;
      if (isLang(saved)) return restoreLang(saved);
      const onPhone = readStoredLanguage();
      if (onPhone !== null) await save(onPhone);
    };
    settle().catch(() => {
      // It could not be read or saved. The language showing is a safe one to keep, and the person
      // can pick again in Settings.
    });

    return () => {
      live = false;
      stop();
    };
  }, [db, restoreLang, saveWith, takeUnsaved]);

  return null;
}
