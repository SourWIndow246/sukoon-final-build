// The result as three lanterns with their words. It used to be a dial with a needle; what it has to
// say, and how it reads to a screen reader, has not changed.

import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import type { Lang, Light } from '../../src/domain/types';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { Meter } from '../../src/ui/Meter';

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the style.
const styleOf = getAnimatedStyle as unknown as (element: unknown) => { opacity: number };
const lampOpacity = () => styleOf(screen.getByTestId('lamp-green-on', { includeHiddenElements: true })).opacity;

/** Everything a screen reader would stop at. */
const stops = () => {
  const found: string[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (typeof node !== 'object' || node === null) return;
    const { props, children } = node as { props: { accessible?: boolean; testID?: string }; children: unknown };
    if (props.accessible === true) found.push(props.testID ?? '?');
    walk(children);
  };
  walk(screen.toJSON());
  return found;
};

const renderMeter = (light: Light, lang?: Lang) =>
  render(
    <ThemeProvider initialMode="dark">
      <Meter light={light} lang={lang} />
    </ThemeProvider>,
  );

describe('Meter', () => {
  it('names the three lights in words, left to right, with no numbers', async () => {
    await renderMeter('yellow');

    const words = screen.getAllByText(/\S/).map((node) => node.props.children as string);
    expect(words).toEqual(['Care at home', 'Watch closely', 'Urgent']);
  });

  it.each([
    ['green', 'Meter: no danger sign in your answers. keep watching.'],
    ['yellow', 'Meter: watch closely'],
    ['red', 'Meter: go to hospital now'],
  ] as const)('reads as one thing to a screen reader for %s', async (light, spoken) => {
    await renderMeter(light);

    expect(screen.getByLabelText(spoken)).toBeOnTheScreen();
    expect(stops()).toEqual(['meter']);
  });

  it('does not announce itself: the traffic light already says the light changed', async () => {
    await renderMeter('red');

    expect(screen.getByTestId('meter').props.accessibilityLiveRegion).toBeUndefined();
  });

  it('is simply lit unless it is told to play, as when a result is opened again', async () => {
    await renderMeter('green');

    expect(lampOpacity()).toBe(1);
  });

  it('shows the light coming on when it is told to play', async () => {
    await render(
      <ThemeProvider initialMode="dark">
        <Meter light="green" play />
      </ThemeProvider>,
    );

    expect(lampOpacity()).toBeLessThan(0.5);
  });

  it('makes the chosen light the bold word', async () => {
    await renderMeter('red');

    const face = (word: string) => StyleSheet.flatten(screen.getByText(word).props.style).fontFamily;
    expect(face('Urgent')).toBe(tokens.type.family.bold);
    expect(face('Watch closely')).toBe(tokens.type.family.regular);
    expect(face('Care at home')).toBe(tokens.type.family.regular);
  });

  it('speaks the language of the chat', async () => {
    await renderMeter('green', 'Hindi');

    expect(screen.getByText('घर पर देखभाल')).toBeOnTheScreen();
  });
});
