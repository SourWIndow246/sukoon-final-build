import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { tokens, type Palette, type TypeScale } from './tokens';

/** What the user picks. `system` follows the phone's light/dark setting. */
export type ThemeMode = 'dark' | 'light' | 'system';

export type Theme = {
  /** Colours for the active theme. */
  c: Palette;
  /** Type scale. */
  t: TypeScale;
  /** The theme actually showing right now (`system` already resolved). */
  mode: 'dark' | 'light';
  /** What the user chose, including `system`; Settings needs it to mark the selected option. */
  preference: ThemeMode;
  setMode: (mode: ThemeMode) => void;
};

type ThemeProviderProps = {
  children: ReactNode;
  /** Starting choice. Defaults to dark; a later task restores the saved choice. */
  initialMode?: ThemeMode;
  /** Called whenever the user changes the choice, so it can be saved. */
  onModeChange?: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children, initialMode = 'dark', onModeChange }: ThemeProviderProps) {
  const [preference, setPreference] = useState<ThemeMode>(initialMode);
  const systemScheme = useColorScheme();

  const setMode = useCallback(
    (next: ThemeMode) => {
      setPreference(next);
      onModeChange?.(next);
    },
    [onModeChange],
  );

  // Dark is the app's default, so an unknown phone setting also resolves to dark.
  const mode: 'dark' | 'light' =
    preference === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : preference;

  const value = useMemo<Theme>(
    () => ({ c: tokens.color[mode], t: tokens.type, mode, preference, setMode }),
    [mode, preference, setMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside a ThemeProvider');
  return theme;
}
