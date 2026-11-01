// Easy reading: one switch in the theme that makes every text style bigger and bolder, and every
// button taller. These tests drive the real ThemeProvider and the real Text and Button.

import type { ReactNode } from 'react';
import { Pressable } from 'react-native';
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
    expect(t.h1.fontSize).toBe(36);
    for (const key of ['h1', 'h2', 'body', 'bodyStrong', 'caption'] as const) {
      expect(t[key].fontSize).toBe(scaled(tokens.type[key].fontSize));
      expect(t[key].lineHeight).toBe(scaled(tokens.type[key].lineHeight));
    }
    expect(t.family).toBe(tokens.type.family);
    expect(t.scale).toBe(tokens.type.scale);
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
