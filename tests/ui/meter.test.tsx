// The result as three lanterns with their words. It used to be a dial with a needle; what it has to
// say, and how it reads to a screen reader, has not changed.

import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import type { Lang, Light } from '../../src/domain/types';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { Meter } from '../../src/ui/Meter';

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
    expect(screen.getByTestId('meter').props.accessible).toBe(true);
  });

  it('does not announce itself: the traffic light already says the light changed', async () => {
    await renderMeter('red');

    expect(screen.getByTestId('meter').props.accessibilityLiveRegion).toBeUndefined();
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
