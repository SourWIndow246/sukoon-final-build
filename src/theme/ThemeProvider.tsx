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
import { useColorScheme, useWindowDimensions } from 'react-native';

import { tokens, type IconSizes, type Palette, type TextStyleToken, type TypeScale } from './tokens';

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
  /** Icon sizes, bigger when the text is. */
  icon: IconSizes;
  /** The theme actually showing right now (`system` already resolved). */
  mode: 'dark' | 'light';
  /** What the user chose, including `system`; Settings needs it to mark the selected option. */
  preference: ThemeMode;
  /** The person chose this: change the look and tell `onModeChange`. The function never changes identity. */
  setMode: (mode: ThemeMode) => void;
  /** Goes up by one each time the person chooses a look or a text size, and never when one is restored. */
  chosen: number;
  /**
   * Put a choice that was saved earlier back in place. Unlike `setMode` it does not call
   * `onModeChange`, because there is nothing new to save. The function never changes identity.
   */
  restoreMode: (mode: ThemeMode) => void;
  /** Whether Easy reading is on: bigger, bolder text and taller buttons everywhere. */
  easyReading: boolean;
  /** The person chose this: change the text size and tell `onEasyReadingChange`. Never changes identity. */
  setEasyReading: (on: boolean) => void;
  /** Put a saved Easy reading choice back in place without telling `onEasyReadingChange`. Never changes identity. */
  restoreEasyReading: (on: boolean) => void;
  /**
   * Whether text is big enough that a layout has to change: Easy reading is on, or the phone's own
   * font size is 1.3 or more. Go to one column, stack an icon above its words, and drop decoration.
   */
  largeText: boolean;
  /** The phone's own font size setting, 1 when it is untouched. */
  fontScale: number;
};

/** The phone font size from which layouts change (see `largeText`). */
const LARGE_FONT_SCALE = tokens.type.scale.extraLarge;

type ThemeProviderProps = {
  children: ReactNode;
  /** Starting choice. Defaults to dark; ThemeSync restores the saved one once the database is open. */
  initialMode?: ThemeMode;
  /** Whether to start in Easy reading. */
  initialEasyReading?: boolean;
  /** Called whenever the user changes the choice with `setMode` (never by `restoreMode`). */
  onModeChange?: (mode: ThemeMode) => void;
  /** Called whenever the user changes Easy reading with `setEasyReading` (never by `restoreEasyReading`). */
  onEasyReadingChange?: (on: boolean) => void;
};

/**
 * Every text style gets bigger by the same step when Easy reading is on, and the plain faces get
 * heavier. The strong ones are bold already.
 */
function enlarge(t: TypeScale): TypeScale {
  const grow = (style: TextStyleToken): TextStyleToken => ({
    ...style,
    fontSize: Math.round(style.fontSize * t.scale.extraLarge),
    lineHeight: Math.round(style.lineHeight * t.scale.extraLarge),
  });
  return {
    ...t,
    h1: grow(t.h1),
    h2: grow(t.h2),
    body: { ...grow(t.body), fontFamily: t.family.semibold },
    bodyStrong: grow(t.bodyStrong),
    caption: { ...grow(t.caption), fontFamily: t.family.semibold },
    tab: grow(t.tab),
  };
}

const growIcon = (size: number) => Math.round(size * tokens.iconLarge);
const LARGE_ICONS: IconSizes = {
  small: growIcon(tokens.icon.small),
  medium: growIcon(tokens.icon.medium),
  tab: growIcon(tokens.icon.tab),
  large: growIcon(tokens.icon.large),
};

// Worked out once, so a component that depends on `t` does not redraw for nothing.
const EASY_TYPE = enlarge(tokens.type);

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({
  children,
  initialMode = DEFAULT_THEME_MODE,
  initialEasyReading = false,
  onModeChange,
  onEasyReadingChange,
}: ThemeProviderProps) {
  const [preference, setPreference] = useState<ThemeMode>(initialMode);
  const [easyReading, setEasyReadingState] = useState(initialEasyReading);
  const [chosen, setChosen] = useState(0);
  const systemScheme = useColorScheme();
  // Android holds the setting as a 32-bit float, so 1.3 arrives as 1.2999999523162842.
  const fontScale = Math.round(useWindowDimensions().fontScale * 100) / 100;
  const largeText = easyReading || fontScale >= LARGE_FONT_SCALE;

  // Held in a ref so `setMode` keeps one identity however the caller writes its callback: a new
  // arrow function on every render must not make everything that depends on `setMode` run again.
  const onModeChangeRef = useRef(onModeChange);
  useEffect(() => {
    onModeChangeRef.current = onModeChange;
  }, [onModeChange]);

  const setMode = useCallback((next: ThemeMode) => {
    setPreference(next);
    setChosen((n) => n + 1);
    onModeChangeRef.current?.(next);
  }, []);

  const restoreMode = useCallback((next: ThemeMode) => setPreference(next), []);

  const onEasyReadingChangeRef = useRef(onEasyReadingChange);
  useEffect(() => {
    onEasyReadingChangeRef.current = onEasyReadingChange;
  }, [onEasyReadingChange]);

  const setEasyReading = useCallback((on: boolean) => {
    setEasyReadingState(on);
    setChosen((n) => n + 1);
    onEasyReadingChangeRef.current?.(on);
  }, []);

  const restoreEasyReading = useCallback((on: boolean) => setEasyReadingState(on), []);

  // Dark is the app's default, so an unknown phone setting also resolves to dark.
  const mode: 'dark' | 'light' =
    preference === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : preference;

  const value = useMemo<Theme>(
    () => ({
      c: tokens.color[mode],
      t: easyReading ? EASY_TYPE : tokens.type,
      icon: largeText ? LARGE_ICONS : tokens.icon,
      mode,
      preference,
      setMode,
      chosen,
      restoreMode,
      easyReading,
      setEasyReading,
      restoreEasyReading,
      largeText,
      fontScale,
    }),
    [
      mode,
      preference,
      setMode,
      chosen,
      restoreMode,
      easyReading,
      setEasyReading,
      restoreEasyReading,
      largeText,
      fontScale,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside a ThemeProvider');
  return theme;
}
