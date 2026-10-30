import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';

import { tokens, type Palette, type TypeScale } from './tokens';

/** What the user picks. `system` follows the phone's light/dark setting. */
export type ThemeMode = 'dark' | 'light' | 'system';

/** What the app looks like until a saved choice says otherwise: dark. */
export const DEFAULT_THEME_MODE: ThemeMode = 'dark';

const THEME_MODES: readonly string[] = ['dark', 'light', 'system'] satisfies ThemeMode[];

/** Whether a saved value is one of the three choices, so a damaged one is never applied. */
export function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && THEME_MODES.includes(value);
}

export type Theme = {
  /** Colours for the active theme. */
  c: Palette;
  /** Type scale. */
  t: TypeScale;
  /** The theme actually showing right now (`system` already resolved). */
  mode: 'dark' | 'light';
  /** What the user chose, including `system`; Settings needs it to mark the selected option. */
  preference: ThemeMode;
  /** The person chose this: change the look and tell `onModeChange`. The function never changes identity. */
  setMode: (mode: ThemeMode) => void;
  /**
   * Put a choice that was saved earlier back in place. Unlike `setMode` it does not call
   * `onModeChange`, because there is nothing new to save. The function never changes identity.
   */
  restoreMode: (mode: ThemeMode) => void;
};

type ThemeProviderProps = {
  children: ReactNode;
  /** Starting choice. Defaults to dark; ThemeSync restores the saved one once the database is open. */
  initialMode?: ThemeMode;
  /** Called whenever the user changes the choice with `setMode` (never by `restoreMode`). */
  onModeChange?: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({
  children,
  initialMode = DEFAULT_THEME_MODE,
  onModeChange,
}: ThemeProviderProps) {
  const [preference, setPreference] = useState<ThemeMode>(initialMode);
  const systemScheme = useColorScheme();

  // Held in a ref so `setMode` keeps one identity however the caller writes its callback: a new
  // arrow function on every render must not make everything that depends on `setMode` run again.
  const onModeChangeRef = useRef(onModeChange);
  useEffect(() => {
    onModeChangeRef.current = onModeChange;
  }, [onModeChange]);

  const setMode = useCallback((next: ThemeMode) => {
    setPreference(next);
    onModeChangeRef.current?.(next);
  }, []);

  const restoreMode = useCallback((next: ThemeMode) => setPreference(next), []);

  // Dark is the app's default, so an unknown phone setting also resolves to dark.
  const mode: 'dark' | 'light' =
    preference === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : preference;

  const value = useMemo<Theme>(
    () => ({ c: tokens.color[mode], t: tokens.type, mode, preference, setMode, restoreMode }),
    [mode, preference, setMode, restoreMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside a ThemeProvider');
  return theme;
}
