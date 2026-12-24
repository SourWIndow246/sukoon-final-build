// The short fade over a change of look or text size. It starts as a sheet of the old ground colour in
// the same drawing as the new look, so the screen never jumps from dark to white in one frame.

import { act, render, screen } from '@testing-library/react-native';

import { ThemeProvider, useTheme, type Theme } from '../../src/theme/ThemeProvider';
import { ThemeVeil } from '../../src/theme/ThemeVeil';
import { tokens } from '../../src/theme/tokens';

let theme: Theme;
function Probe() {
  theme = useTheme();
  return null;
}

const veil = () => screen.queryByTestId('theme-veil', { includeHiddenElements: true });
const open = () =>
  render(
    <ThemeProvider>
      <Probe />
      <ThemeVeil />
    </ThemeProvider>,
  );

it('is not there until someone changes something', async () => {
  await open();
  expect(veil()).toBeNull();
});

it('covers a change of look with the old ground, lets touches through, and is gone from the reader', async () => {
  await open();
  await act(async () => theme.setMode('light'));

  expect(veil()).toHaveStyle({ backgroundColor: tokens.color.dark.bg });
  expect(veil()?.props.pointerEvents).toBe('none');
  expect(screen.queryByTestId('theme-veil')).toBeNull();

  await act(async () => theme.setMode('dark'));
  expect(veil()).toHaveStyle({ backgroundColor: tokens.color.light.bg });
});

it('covers a change of text size too', async () => {
  await open();
  await act(async () => theme.setEasyReading(true));
  expect(veil()).toHaveStyle({ backgroundColor: tokens.color.dark.bg });
});

it('stays away when a saved look is put back, and when the choice changes nothing to see', async () => {
  await open();
  await act(async () => theme.restoreMode('light'));
  await act(async () => theme.restoreEasyReading(true));
  expect(veil()).toBeNull();

  await act(async () => theme.setMode('light'));
  expect(veil()).toBeNull();

  // The next real change starts from the ground that was restored, not from the first one.
  await act(async () => theme.setMode('dark'));
  expect(veil()).toHaveStyle({ backgroundColor: tokens.color.light.bg });
});
