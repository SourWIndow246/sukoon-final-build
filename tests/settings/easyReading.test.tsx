// Settings: the Easy reading switch. The real Settings tab under the real tab layout, with a real
// in-memory database, as in tests/screens/settings.test.tsx.

import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import type { OpenDb } from '../../src/db/Db';
import { getSetting, setSetting } from '../../src/db/settings';
import { tryAgain } from '../../src/result/resultCopy';
import { couldNotRead } from '../../src/settings/settingsCopy';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { ThemeSync } from '../../src/theme/ThemeSync';
import { tokens } from '../../src/theme/tokens';
import { ToastProvider } from '../../src/ui/Toast';
import { closeDb, freshDb } from '../screens/currentDb';
import { renderScreens, tabRoutes } from '../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('../../src/auth/SessionProvider', () => ({
  useSession: () => ({ userId: 'user-1', loading: false, signOut: jest.fn() }),
}));

let db: OpenDb;

async function openSettings() {
  const view = await renderScreens(tabRoutes, '/settings');
  await screen.findByRole('header', { name: 'Settings' });
  return view;
}

/** The app's own layout order: ThemeSync sits inside the theme and reads once the database is open. */
function SyncedLayout() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ThemeSync />
        <Stack screenOptions={{ headerShown: false }} />
      </ToastProvider>
    </ThemeProvider>
  );
}

const easySwitch = () => screen.getByRole('switch', { name: 'Easy reading' });
const titleSize = () => screen.getByRole('header', { name: 'Settings' });
const BIG_TITLE = Math.round(tokens.type.h1.fontSize * tokens.type.scale.extraLarge);

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Settings: Easy reading', () => {
  it('shows an "Easy reading" switch, off by default', async () => {
    await openSettings();

    expect(easySwitch()).toBeOnTheScreen();
    expect(easySwitch()).not.toBeChecked();
    expect(screen.getByText('Bigger, bolder text and taller buttons on every screen.')).toBeOnTheScreen();
  });

  it('turning it on saves easyReading=on and enlarges text at once', async () => {
    await openSettings();
    expect(titleSize()).toHaveStyle({ fontSize: tokens.type.h1.fontSize });

    await fireEvent.press(easySwitch());

    await waitFor(() => expect(easySwitch()).toBeChecked());
    expect(titleSize()).toHaveStyle({ fontSize: BIG_TITLE });
    expect(await getSetting(db, 'easyReading')).toBe('on');
  });

  it('turning it off again saves easyReading=off', async () => {
    await openSettings();
    await fireEvent.press(easySwitch());
    await waitFor(() => expect(easySwitch()).toBeChecked());

    await fireEvent.press(easySwitch());

    await waitFor(() => expect(easySwitch()).not.toBeChecked());
    expect(await getSetting(db, 'easyReading')).toBe('off');
    expect(titleSize()).toHaveStyle({ fontSize: tokens.type.h1.fontSize });
  });

  it('ThemeSync restores a saved easyReading=on', async () => {
    await setSetting(db, 'easyReading', 'on');

    await renderRouter({ _layout: SyncedLayout, ...tabRoutes }, { initialUrl: '/settings' });
    await screen.findByRole('header', { name: 'Settings' });

    await waitFor(() => expect(easySwitch()).toBeChecked());
    expect(titleSize()).toHaveStyle({ fontSize: BIG_TITLE });
  });

  it('never says "Off" when the saved choice could not be read, and puts it right on Try again', async () => {
    await setSetting(db, 'easyReading', 'on');
    const first = db.first.bind(db);
    const broken = jest.spyOn(db, 'first').mockImplementation((sql, args) =>
      args?.[0] === 'easyReading' ? Promise.reject(new Error('disk error')) : first(sql, args),
    );
    await renderRouter({ _layout: SyncedLayout, ...tabRoutes }, { initialUrl: '/settings' });

    expect(await screen.findByText(couldNotRead('English'))).toBeOnTheScreen();
    expect(easySwitch()).toBeDisabled();
    expect(within(easySwitch()).queryByText('Off')).toBeNull();

    broken.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: tryAgain('English') }));

    await waitFor(() => expect(easySwitch()).toBeChecked());
    expect(titleSize()).toHaveStyle({ fontSize: BIG_TITLE });
    expect(screen.queryByText(couldNotRead('English'))).toBeNull();
  });

  it('a failed save leaves it off and says it was not saved', async () => {
    await openSettings();
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(easySwitch());

    expect(await screen.findByText('Your choice was not saved. Please try again.')).toBeOnTheScreen();
    expect(easySwitch()).not.toBeChecked();
    expect(titleSize()).toHaveStyle({ fontSize: tokens.type.h1.fontSize });
  });
});
