import { useCallback } from 'react';

import { useDb } from '../db/DbProvider';
import { setSetting } from '../db/settings';
import { SAVE_FAILED } from '../settings/settingsCopy';
import { useToast } from '../ui/Toast';
import { useTheme, type ThemeMode } from './ThemeProvider';

/**
 * Saves the look the person chose, then changes the whole app to it. Resolves true when it did.
 * When the choice cannot be saved the look stays as it was, a toast says so, and it resolves false.
 */
export function useSaveAppearance(): (mode: ThemeMode) => Promise<boolean> {
  const db = useDb();
  const toast = useToast();
  const { setMode } = useTheme();

  return useCallback(
    async (mode) => {
      try {
        await setSetting(db, 'appearance', mode);
      } catch {
        toast.show(SAVE_FAILED, 'error');
        return false;
      }
      setMode(mode);
      return true;
    },
    [db, toast, setMode],
  );
}
