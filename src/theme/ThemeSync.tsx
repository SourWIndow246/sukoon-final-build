import { useEffect } from 'react';

import { useDb } from '../db/DbProvider';
import { getSetting } from '../db/settings';
import { DEFAULT_THEME_MODE, isThemeMode, useTheme } from './ThemeProvider';

/**
 * Brings back the Dark / Light / Phone setting this account saved. The theme sits above the
 * database, so it starts on the default and cannot read the choice itself; this runs once the
 * signed-in account's database is open, reads `appearance`, and puts it in place.
 *
 * Nothing saved (or something that is not a choice) means the default, so the next person to sign
 * in on a phone never inherits the last person's look. It only reads: restoring is not a change, so
 * nothing is written back. Settings is what saves, when the person chooses. Draws nothing.
 */
export function ThemeSync(): null {
  const db = useDb();
  const { restoreMode } = useTheme();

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
    return () => {
      live = false;
    };
  }, [db, restoreMode]);

  return null;
}
