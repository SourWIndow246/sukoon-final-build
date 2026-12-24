import { useEffect } from 'react';

import { useAccountId, useDb } from '../db/DbProvider';
import { getSetting, setSetting } from '../db/settings';
import type { Lang } from '../domain/types';
import { useLanguageSaving } from './LanguageProvider';
import { isLang } from './say';

/**
 * Joins the app's language to the signed-in account's settings, as ThemeSync does for the look.
 * When the account's database opens:
 * - a language picked before signing in, or that this account could not save last time, wins and is
 *   saved for the account, even when the app was closed in between;
 * - else the account's saved language comes back;
 * - else the language showing stays, and nothing is saved: it may be another person's on this phone.
 *   (The look goes back to its default here; the language does not, because the person has just
 *   read the sign-in screen in it.)
 * While it is mounted every new choice is saved in the account too. Draws nothing.
 */
export function LanguageSync(): null {
  const db = useDb();
  const userId = useAccountId();
  const { show, join, saveWaiting } = useLanguageSaving();

  useEffect(() => {
    let live = true;
    const account = {
      userId,
      save: (lang: Lang) => setSetting(db, 'language', lang),
      onPick: () => {
        live = false; // a choice made while the saved one is still being read is the newer one
      },
    };
    const leave = join(account);

    const settle = async () => {
      if (await saveWaiting(account)) return;
      const saved = await getSetting(db, 'language');
      if (live && isLang(saved)) show(saved);
    };
    settle().catch(() => {
      // It could not be read or saved. The language showing is a safe one to keep, and the person
      // can pick again in Settings.
    });

    return () => {
      live = false;
      leave();
    };
  }, [db, join, saveWaiting, show, userId]);

  return null;
}
