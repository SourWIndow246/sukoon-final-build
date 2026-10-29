import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react-native';

import { tokens } from '../../src/theme/tokens';
import {
  DEFAULT_THEME_MODE,
  ThemeProvider,
  isThemeMode,
  useTheme,
  type ThemeMode,
} from '../../src/theme/ThemeProvider';

// react-native's useColorScheme only re-renders on native appearance events, which never
// fire under Jest, so the phone's setting is driven through a mock instead.
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(),
}));
const mockUseColorScheme = jest.requireMock('react-native/Libraries/Utilities/useColorScheme')
  .default as jest.Mock;

function wrapperWith(props: { initialMode?: ThemeMode; onModeChange?: (m: ThemeMode) => void }) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <ThemeProvider {...props}>{children}</ThemeProvider>;
  };
}

beforeEach(() => {
  mockUseColorScheme.mockReturnValue('light');
});

describe('ThemeProvider', () => {
  it('defaults to the dark theme, even when the phone is set to light', async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({}) });
    expect(result.current.mode).toBe('dark');
    expect(result.current.preference).toBe('dark');
    expect(result.current.c).toEqual(tokens.color.dark);
    expect(result.current.t).toBe(tokens.type);
  });

  it('starts in the initial mode it is given', async () => {
    const { result } = await renderHook(() => useTheme(), {
      wrapper: wrapperWith({ initialMode: 'light' }),
    });
    expect(result.current.mode).toBe('light');
    expect(result.current.c).toEqual(tokens.color.light);
  });

  it('setMode switches the palette and reports the change once', async () => {
    const onModeChange = jest.fn();
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({ onModeChange }) });

    await act(async () => {
      result.current.setMode('light');
    });

    expect(result.current.mode).toBe('light');
    expect(result.current.c).toEqual(tokens.color.light);
    expect(onModeChange).toHaveBeenCalledTimes(1);
    expect(onModeChange).toHaveBeenCalledWith('light');
  });

  it('follows the phone setting when the mode is system', async () => {
    mockUseColorScheme.mockReturnValue('light');
    const { result, rerender } = await renderHook(() => useTheme(), {
      wrapper: wrapperWith({ initialMode: 'system' }),
    });
    expect(result.current.preference).toBe('system');
    expect(result.current.mode).toBe('light');

    mockUseColorScheme.mockReturnValue('dark');
    await rerender({});
    expect(result.current.mode).toBe('dark');
    expect(result.current.c).toEqual(tokens.color.dark);
  });

  it('falls back to dark when the phone setting is unknown', async () => {
    mockUseColorScheme.mockReturnValue(null);
    const { result } = await renderHook(() => useTheme(), {
      wrapper: wrapperWith({ initialMode: 'system' }),
    });
    expect(result.current.mode).toBe('dark');
  });

  it('remembers that system was chosen, and reports it', async () => {
    const onModeChange = jest.fn();
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({ onModeChange }) });

    await act(async () => {
      result.current.setMode('system');
    });

    expect(result.current.preference).toBe('system');
    expect(result.current.mode).toBe('light');
    expect(onModeChange).toHaveBeenCalledWith('system');
  });

  it('fails loudly when used outside the provider', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(renderHook(() => useTheme())).rejects.toThrow(/ThemeProvider/);
    spy.mockRestore();
  });
});

describe('ThemeProvider: setMode and restoreMode', () => {
  it('keeps the same setMode and restoreMode across renders, whatever happens to the callback prop', async () => {
    // A new arrow function on every render, as a screen would pass it.
    function Wrapper({ children }: { children: ReactNode }) {
      return <ThemeProvider onModeChange={() => {}}>{children}</ThemeProvider>;
    }
    const { result, rerender } = await renderHook(() => useTheme(), { wrapper: Wrapper });
    const { setMode, restoreMode } = result.current;

    await rerender({});
    expect(result.current.setMode).toBe(setMode);
    expect(result.current.restoreMode).toBe(restoreMode);

    await act(async () => {
      result.current.setMode('light');
    });
    expect(result.current.mode).toBe('light');
    expect(result.current.setMode).toBe(setMode);
    expect(result.current.restoreMode).toBe(restoreMode);
  });

  it('reports a change to the newest onModeChange, even through a setMode taken before it changed', async () => {
    const first = jest.fn();
    const second = jest.fn();
    let handler = first;
    function Wrapper({ children }: { children: ReactNode }) {
      const forThisRender = handler; // read while rendering, so each render holds its own function
      return <ThemeProvider onModeChange={(m) => forThisRender(m)}>{children}</ThemeProvider>;
    }
    const { result, rerender } = await renderHook(() => useTheme(), { wrapper: Wrapper });
    const oldSetMode = result.current.setMode;

    handler = second;
    await rerender({});
    await act(async () => {
      oldSetMode('light');
    });

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledWith('light');
  });

  it('restoreMode puts a saved choice in place without reporting it as a change', async () => {
    const onModeChange = jest.fn();
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({ onModeChange }) });

    await act(async () => {
      result.current.restoreMode('light');
    });

    expect(result.current.mode).toBe('light');
    expect(result.current.preference).toBe('light');
    expect(result.current.c).toEqual(tokens.color.light);
    expect(onModeChange).not.toHaveBeenCalled();
  });

  it('restoreMode can bring back "system" too, and follows the phone', async () => {
    mockUseColorScheme.mockReturnValue('light');
    const onModeChange = jest.fn();
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({ onModeChange }) });

    await act(async () => {
      result.current.restoreMode('system');
    });

    expect(result.current.preference).toBe('system');
    expect(result.current.mode).toBe('light');
    expect(onModeChange).not.toHaveBeenCalled();
  });
});

describe('reading a saved choice', () => {
  it('knows the three modes and nothing else', () => {
    expect(isThemeMode('dark')).toBe(true);
    expect(isThemeMode('light')).toBe(true);
    expect(isThemeMode('system')).toBe(true);
    expect(isThemeMode('Dark')).toBe(false);
    expect(isThemeMode('')).toBe(false);
    expect(isThemeMode(null)).toBe(false);
    expect(isThemeMode(undefined)).toBe(false);
  });

  it('starts on dark', () => {
    expect(DEFAULT_THEME_MODE).toBe('dark');
  });
});

