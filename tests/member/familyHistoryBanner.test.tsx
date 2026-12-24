// The soft yellow family-history banner. Its text must stay readable on the yellow wash in both
// themes (4.5:1), so this reads the colours the banner really draws with and measures them.

import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import { blendHex, contrastRatio } from '../../src/domain/contrast';
import { FamilyHistoryBanner } from '../../src/member/dashboard/FamilyHistoryBanner';
import { ThemeProvider, type ThemeMode } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';

const NOTE = 'Family history: watch for early signs of diabetes (Dadi)';
const MIN_CONTRAST = 4.5;

function renderBanner(mode: ThemeMode) {
  return render(
    <ThemeProvider initialMode={mode}>
      <FamilyHistoryBanner note={NOTE} />
    </ThemeProvider>,
  );
}

describe.each(['dark', 'light'] as const)('FamilyHistoryBanner in the %s theme', (mode) => {
  const palette = tokens.color[mode];

  it('says the note in full', async () => {
    await renderBanner(mode);

    expect(screen.getByText(NOTE)).toBeOnTheScreen();
  });

  it('is a yellow wash with a yellow edge: the lamp colour mixed into the screen colour', async () => {
    await renderBanner(mode);

    const banner = StyleSheet.flatten(screen.getByTestId('family-history-banner').props.style);

    expect(banner.borderColor).toBe(palette.yellow);
    expect(banner.backgroundColor).toBe(blendHex(palette.yellow, palette.bg, tokens.opacity.tint));
    expect(banner.backgroundColor).not.toBe(palette.bg);
  });

  it(`keeps its text at ${MIN_CONTRAST}:1 or better on the wash`, async () => {
    await renderBanner(mode);

    const banner = StyleSheet.flatten(screen.getByTestId('family-history-banner').props.style);
    const text = StyleSheet.flatten(screen.getByText(NOTE).props.style);

    expect(text.color).toBe(palette.text);
    expect(contrastRatio(text.color as string, banner.backgroundColor as string)).toBeGreaterThanOrEqual(
      MIN_CONTRAST,
    );
  });
});
