// A chat bubble: Sukoon's on the left in the surface colour, the person's on the right in the
// primary colour. A new one eases up into place.

import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { LanguageProvider } from '../../src/i18n';
import { ThemeProvider, type ThemeMode } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { Bubble } from '../../src/ui/Bubble';

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion,
}));

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;
const opacityOf = (element: unknown) => animatedStyleOf(element).opacity as number;
const translateYOf = (element: unknown) =>
  (animatedStyleOf(element).transform as { translateY: number }[])[0].translateY;

const frameMs = 16;
const SETTLE_MS = tokens.motion.slow * 4;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

function renderBubble(props: ComponentProps<typeof Bubble>, mode: ThemeMode = 'dark') {
  return render(
    <ThemeProvider initialMode={mode}>
      <Bubble {...props} />
    </ThemeProvider>,
  );
}

beforeEach(() => {
  mockReducedMotion = false;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Bubble', () => {
  it('shows what was said', async () => {
    await renderBubble({ role: 'assistant', text: 'What is troubling Papa today?' });

    expect(screen.getByText('What is troubling Papa today?')).toBeOnTheScreen();
  });

  it('puts Sukoon on the left in the surface colour', async () => {
    await renderBubble({ role: 'assistant', text: 'Hello', testID: 'bubble' });

    const style = StyleSheet.flatten(screen.getByTestId('bubble').props.style);
    expect(style.alignSelf).toBe('flex-start');
    expect(style.backgroundColor).toBe(tokens.color.dark.surface);
    expect(StyleSheet.flatten(screen.getByText('Hello').props.style).color).toBe(tokens.color.dark.text);
  });

  it('puts the person on the right in the raised colour', async () => {
    await renderBubble({ role: 'user', text: 'Stomach ache', testID: 'bubble' });

    const style = StyleSheet.flatten(screen.getByTestId('bubble').props.style);
    expect(style.alignSelf).toBe('flex-end');
    expect(style.backgroundColor).toBe(tokens.color.dark.raised);
    expect(StyleSheet.flatten(screen.getByText('Stomach ache').props.style).color).toBe(tokens.color.dark.text);
  });

  it('follows the light theme too', async () => {
    await renderBubble({ role: 'user', text: 'Hi', testID: 'bubble' }, 'light');

    expect(StyleSheet.flatten(screen.getByTestId('bubble').props.style).backgroundColor).toBe(
      tokens.color.light.raised,
    );
  });

  it('points its one small corner at who said it', async () => {
    await render(
      <ThemeProvider>
        <Bubble role="assistant" text="How bad is it?" testID="theirs" />
        <Bubble role="user" text="Mild" testID="mine" />
      </ThemeProvider>,
    );
    const { big, small } = tokens.leaf.bubble;
    expect(screen.getByTestId('theirs')).toHaveStyle({ borderTopLeftRadius: small, borderBottomRightRadius: big });
    expect(screen.getByTestId('mine')).toHaveStyle({ borderTopLeftRadius: big, borderBottomRightRadius: small });
  });

  it('says who is speaking in the language of the app', async () => {
    await render(
      <LanguageProvider initialLang="Hindi">
        <ThemeProvider>
          <Bubble role="user" text="हल्का" />
        </ThemeProvider>
      </LanguageProvider>,
    );
    expect(screen.getByLabelText('आप: हल्का')).toBeOnTheScreen();
  });

  it('unfolds in place of the typing dots: there from the first frame, never blank', async () => {
    await renderBubble({ role: 'assistant', text: 'Hello', unfold: true, testID: 'bubble' });
    const bubble = screen.getByTestId('bubble');
    const scale = () => (animatedStyleOf(bubble).transform as { scale: number }[])[0].scale;
    expect(animatedStyleOf(bubble).opacity).toBeUndefined();
    expect(scale()).toBeGreaterThan(0.9);
    expect(scale()).toBeLessThan(1);

    await advance(SETTLE_MS);
    expect(scale()).toBeCloseTo(1, 5);
  });

  it('is named for a screen reader by who said it', async () => {
    await render(
      <ThemeProvider>
        <Bubble role="assistant" text="How bad is it?" />
        <Bubble role="user" text="Mild" />
      </ThemeProvider>,
    );

    expect(screen.getByLabelText('Sukoon: How bad is it?')).toBeOnTheScreen();
    expect(screen.getByLabelText('You: Mild')).toBeOnTheScreen();
  });

  it('eases up from 16 dp below while fading in', async () => {
    await renderBubble({ role: 'assistant', text: 'Hello', testID: 'bubble' });
    const bubble = screen.getByTestId('bubble');
    expect(opacityOf(bubble)).toBe(0);
    expect(translateYOf(bubble)).toBe(tokens.space[3]);

    await advance(SETTLE_MS);

    expect(opacityOf(bubble)).toBeCloseTo(1, 2);
    expect(translateYOf(bubble)).toBeCloseTo(0, 1);
  });

  it('appears in place at once with reduce motion on', async () => {
    mockReducedMotion = true;
    await renderBubble({ role: 'user', text: 'Hello', testID: 'bubble' });

    await advance(frameMs);

    expect(opacityOf(screen.getByTestId('bubble'))).toBe(1);
    expect(translateYOf(screen.getByTestId('bubble'))).toBe(0);
  });

  it('can be placed without the entrance, for messages that were already there', async () => {
    await renderBubble({ role: 'assistant', text: 'Earlier', instant: true, testID: 'bubble' });

    const style = StyleSheet.flatten(screen.getByTestId('bubble').props.style);
    expect(style.opacity).toBeUndefined();
    expect(JSON.stringify(style)).not.toContain('translateY');
  });
});
