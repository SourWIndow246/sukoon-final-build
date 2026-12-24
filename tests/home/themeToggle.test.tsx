// The Home light/dark switch: a sun or moon button beside the wordmark. Real theme, toast
// and a real in-memory database, as in the other screen tests.

import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ThemeToggle } from '../../src/home/ThemeToggle';
import type { OpenDb } from '../../src/db/Db';
import { getSetting } from '../../src/db/settings';
import { ThemeProvider, useTheme, type ThemeMode } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { LanguageProvider } from '../../src/i18n';
import { ToastProvider } from '../../src/ui/Toast';
import { Text } from '../../src/ui/Text';
import { closeDb, freshDb } from '../screens/currentDb';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockUseColorScheme = jest.requireMock('react-native/Libraries/Utilities/useColorScheme')
  .default as jest.Mock;

let db: OpenDb;

/** Shows the theme that is on, so a test can see the whole app change. */
function ModeProbe() {
  const { mode, preference } = useTheme();
  return <Text testID="probe">{`${mode}/${preference}`}</Text>;
}

/** Turns Easy reading on as soon as it is on the screen. */
function EasyReadingOn() {
  const { restoreEasyReading } = useTheme();
  useEffect(() => restoreEasyReading(true), [restoreEasyReading]);
  return null;
}

async function renderToggle(initialMode: ThemeMode = 'dark', easyReading = false) {
  return render(
    <ThemeProvider initialMode={initialMode}>
      <ToastProvider>
        {easyReading && <EasyReadingOn />}
        <ThemeToggle />
        <ModeProbe />
      </ToastProvider>
    </ThemeProvider>,
  );
}

beforeEach(async () => {
  db = await freshDb();
  mockUseColorScheme.mockReturnValue('dark');
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Home theme switch', () => {
  it('in dark mode shows a sun button named "Switch to light look"; pressing it saves appearance=light and the theme becomes light', async () => {
    await renderToggle('dark');
    const button = screen.getByRole('button', { name: 'Switch to light look' });
    expect(screen.getByTestId('theme-toggle-sun')).toBeOnTheScreen();
    expect(screen.queryByTestId('theme-toggle-moon')).not.toBeOnTheScreen();

    await fireEvent.press(button);

    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('light/light'));
    expect(await getSetting(db, 'appearance')).toBe('light');
    expect(screen.getByRole('button', { name: 'Switch to dark look' })).toBeOnTheScreen();
  });

  it('in light mode shows a moon button named "Switch to dark look"', async () => {
    await renderToggle('light');

    expect(screen.getByRole('button', { name: 'Switch to dark look' })).toBeOnTheScreen();
    expect(screen.getByTestId('theme-toggle-moon')).toBeOnTheScreen();
    expect(screen.queryByTestId('theme-toggle-sun')).not.toBeOnTheScreen();
  });

  it('with the phone setting showing dark, pressing it saves light', async () => {
    await renderToggle('system');
    expect(screen.getByTestId('probe')).toHaveTextContent('dark/system');

    await fireEvent.press(screen.getByRole('button', { name: 'Switch to light look' }));

    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('light/light'));
    expect(await getSetting(db, 'appearance')).toBe('light');
  });

  it('keeps the look, and says so, when the choice could not be saved', async () => {
    await renderToggle('dark');
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(screen.getByRole('button', { name: 'Switch to light look' }));

    expect(await screen.findByText('Could not save your choice. Please try again.')).toBeOnTheScreen();
    expect(screen.getByTestId('probe')).toHaveTextContent('dark/dark');
  });

  it('says what it does in the language of the app', async () => {
    await render(
      <LanguageProvider initialLang="Hindi">
        <ThemeProvider initialMode="dark">
          <ToastProvider>
            <ThemeToggle />
          </ToastProvider>
        </ThemeProvider>
      </LanguageProvider>,
    );

    expect(screen.getByRole('button', { name: 'हल्के रंग में बदलें' })).toBeOnTheScreen();
  });

  it('the button is at least tokens.touch square', async () => {
    await renderToggle('dark');

    const style = StyleSheet.flatten(screen.getByRole('button', { name: 'Switch to light look' }).props.style);

    expect(style.width).toBe(tokens.touch);
    expect(style.height).toBe(tokens.touch);
  });

  it('with Easy reading on the button is 56 dp square, as the other controls are', async () => {
    await renderToggle('dark', true);

    await waitFor(() => {
      const style = StyleSheet.flatten(screen.getByRole('button', { name: 'Switch to light look' }).props.style);
      expect(style.width).toBe(tokens.touch + tokens.space[1]);
      expect(style.height).toBe(tokens.touch + tokens.space[1]);
    });
  });
});
