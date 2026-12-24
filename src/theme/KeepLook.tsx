import { useEffect } from 'react';

import { storeLook } from './lookStore';
import { useTheme } from './ThemeProvider';

/** Keeps the look showing now for the next start of the app. Draws nothing; mount it once. */
export function KeepLook(): null {
  const { preference, easyReading } = useTheme();
  useEffect(() => {
    void storeLook({ mode: preference, easyReading });
  }, [preference, easyReading]);
  return null;
}
