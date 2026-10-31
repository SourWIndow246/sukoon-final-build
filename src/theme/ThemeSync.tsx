import { useEffect } from 'react';

import { useDb } from '../db/DbProvider';
import { getSetting } from '../db/settings';
import { DEFAULT_THEME_MODE, isThemeMode, useTheme } from './ThemeProvider';

/**
 * Brings back the Dark / Light / Phone setting and the Easy reading switch this account saved. The
 * theme sits above the database, so it starts on the defaults and cannot read the choices itself;
 * this runs once the signed-in account's database is open, reads `appearance` and `easyReading`,
 * and puts them in place.
 *
 * Nothing saved (or something that is not a choice) means the default, so the next person to sign
 * in on a phone never inherits the last person's look or text size. It only reads: restoring is not a change, so
 * nothing is written back. Settings is what saves, when the person chooses. Draws nothing.
 */
export function ThemeSync(): null {
  const db = useDb();
  const { restoreMode, restoreEasyReading } = useTheme();

  useEffect(() => {
    let live = true;
    getSetting(db, 'appearance').then(
      (saved) => {
        if (live) restoreMode(isThemeMode(saved) ? saved : DEFAULT_THEME_MODE);
      },
      () => {
        // The choice could not be read. The look it has is a safe one to keep, and the person
        // can pick again in Settings.
      },
    );
    getSetting(db, 'easyReading').then(
      (saved) => {
        if (live) restoreEasyReading(saved === 'on');
      },
      () => {
        // Same as above: keep the text size it has, and the person can switch it in Settings.
      },
    );
    return () => {
      live = false;
    };
  }, [db, restoreMode, restoreEasyReading]);

  return null;
}
