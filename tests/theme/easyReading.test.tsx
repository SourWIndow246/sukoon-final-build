// Easy reading: one switch in the theme that makes every text style bigger and bolder, and every
// button taller. These tests drive the real ThemeProvider and the real Text and Button.

import type { ReactNode } from 'react';
import { Dimensions, Pressable } from 'react-native';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';

import { ThemeProvider, useTheme } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { Button } from '../../src/ui/Button';
import { Text } from '../../src/ui/Text';

const scaled = (n: number) => Math.round(n * tokens.type.scale.extraLarge);

function wrapperWith(props: { onEasyReadingChange?: (on: boolean) => void }) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <ThemeProvider {...props}>{children}</ThemeProvider>;
  };
}

/** A button that turns easy reading on from inside the provider, then draws what is given. */
function EasyOn({ children }: { children: ReactNode }) {
  const { setEasyReading } = useTheme();
  return (
    <>
      <Pressable testID="turn-on" onPress={() => setEasyReading(true)} />
      {children}
    </>
  );
}

async function renderEasy(ui: ReactNode) {
  const view = await render(
    <ThemeProvider>
      <EasyOn>{ui}</EasyOn>
    </ThemeProvider>,
  );
  await fireEvent.press(screen.getByTestId('turn-on'));
  return view;
}

describe('Easy reading: the theme', () => {
  it('is off to begin with, and leaves the type scale exactly as it was', async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({}) });
    expect(result.current.easyReading).toBe(false);
    expect(result.current.t).toBe(tokens.type);
  });

  it('scales every text style by tokens.type.scale.extraLarge when easy reading is on', async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({}) });

    await act(async () => result.current.setEasyReading(true));

    const { t } = result.current;
    expect(result.current.easyReading).toBe(true);
    expect(t.body.fontSize).toBe(22);
    expect(t.h1.fontSize).toBe(39);
    for (const key of ['h1', 'h2', 'body', 'bodyStrong', 'caption', 'tab'] as const) {
      expect(t[key].fontSize).toBe(scaled(tokens.type[key].fontSize));
      expect(t[key].lineHeight).toBe(scaled(tokens.type[key].lineHeight));
    }
    expect(t.family).toBe(tokens.type.family);
    expect(t.scale).toBe(tokens.type.scale);
  });

  it('makes the thin faces heavier, so a style taken straight from the theme is bolder too', async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({}) });
    await act(async () => result.current.setEasyReading(true));

    expect(result.current.t.body.fontFamily).toBe(tokens.type.family.semibold);
    expect(result.current.t.caption.fontFamily).toBe(tokens.type.family.semibold);
    expect(result.current.t.bodyStrong.fontFamily).toBe(tokens.type.family.bold);
  });

  it('makes icons a quarter bigger along with the words', async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({}) });
    expect(result.current.icon).toEqual({ small: 20, medium: 24, tab: 28, large: 32 });

    await act(async () => result.current.setEasyReading(true));

    expect(result.current.icon).toEqual({ small: 25, medium: 30, tab: 35, large: 40 });
  });

  it('goes back to the plain scale when it is turned off again', async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({}) });

    await act(async () => result.current.setEasyReading(true));
    await act(async () => result.current.setEasyReading(false));

    expect(result.current.t).toBe(tokens.type);
  });

  it('restoreEasyReading does not call onEasyReadingChange; setEasyReading does', async () => {
    const onEasyReadingChange = jest.fn();
    const { result } = await renderHook(() => useTheme(), {
      wrapper: wrapperWith({ onEasyReadingChange }),
    });

    await act(async () => result.current.restoreEasyReading(true));
    expect(result.current.easyReading).toBe(true);
    expect(onEasyReadingChange).not.toHaveBeenCalled();

    await act(async () => result.current.setEasyReading(false));
    expect(result.current.easyReading).toBe(false);
    expect(onEasyReadingChange).toHaveBeenCalledTimes(1);
    expect(onEasyReadingChange).toHaveBeenCalledWith(false);
  });

  it('keeps setEasyReading and restoreEasyReading the same functions across changes', async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({}) });
    const { setEasyReading, restoreEasyReading } = result.current;

    await act(async () => result.current.setEasyReading(true));

    expect(result.current.setEasyReading).toBe(setEasyReading);
    expect(result.current.restoreEasyReading).toBe(restoreEasyReading);
  });
});

describe('largeText', () => {
  const before = Dimensions.get('window');
  afterEach(async () => {
    await act(async () => Dimensions.set({ window: before }));
  });
  const phoneFontSize = (fontScale: number) => act(async () => Dimensions.set({ window: { ...before, fontScale } }));

  it('is false on an untouched phone, and true with Easy reading on', async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({}) });
    expect(result.current.largeText).toBe(false);

    await act(async () => result.current.setEasyReading(true));
    expect(result.current.largeText).toBe(true);
  });

  it("follows the phone's own font size, from 1.3 up, while the app is open", async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper: wrapperWith({}) });

    // Android holds the setting as a 32-bit float, so 1.3 arrives as 1.2999999523162842.
    await phoneFontSize(Math.fround(1.15));
    expect(result.current.largeText).toBe(false);
    await phoneFontSize(Math.fround(1.29));
    expect(result.current.largeText).toBe(false);
    await phoneFontSize(Math.fround(1.3));
    expect(result.current.largeText).toBe(true);
    expect(result.current.fontScale).toBe(1.3);
    // The phone already makes the words bigger; the theme does not do it a second time.
    expect(result.current.t).toBe(tokens.type);
  });
});

describe('Easy reading: Text and Button', () => {
  it('Text body uses the semibold face when easy reading is on', async () => {
    await render(
      <ThemeProvider>
        <Text>Plain line</Text>
      </ThemeProvider>,
    );
    expect(screen.getByText('Plain line')).toHaveStyle({
      fontFamily: tokens.type.family.regular,
      fontSize: 17,
    });

    await renderEasy(<Text>Easy line</Text>);
    expect(screen.getByText('Easy line')).toHaveStyle({
      fontFamily: tokens.type.family.semibold,
      fontSize: scaled(17),
    });
  });

  it('makes Hindi and small captions bolder as well', async () => {
    await renderEasy(
      <>
        <Text>नमस्ते</Text>
        <Text variant="caption">Small words</Text>
      </>,
    );
    const { semibold } = tokens.type.family;
    expect(screen.getByText('नमस्ते')).toHaveStyle({ fontFamily: semibold });
    expect(screen.getByText('Small words')).toHaveStyle({ fontFamily: semibold });
  });

  it('keeps the Devanagari line height at least 1.5 × the scaled size', async () => {
    await renderEasy(<Text>नमस्ते दोस्त</Text>);

    expect(screen.getByText('नमस्ते दोस्त')).toHaveStyle({ fontSize: 22 });
    const lineHeight = screen.getByText('नमस्ते दोस्त').props.style[0].lineHeight as number;
    expect(lineHeight).toBeGreaterThanOrEqual(Math.round(22 * 1.5));
  });

  it('Button is at least tokens.touch + tokens.space[1] tall when easy reading is on', async () => {
    await render(
      <ThemeProvider>
        <Button label="Plain" onPress={() => {}} />
      </ThemeProvider>,
    );
    expect(screen.getByRole('button', { name: 'Plain' })).toHaveStyle({ minHeight: tokens.touch });

    await renderEasy(<Button label="Easy" onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Easy' })).toHaveStyle({
      minHeight: tokens.touch + tokens.space[1],
    });
  });
});
