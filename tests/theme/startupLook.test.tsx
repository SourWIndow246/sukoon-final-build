// The look is known before the account's database opens: the phone keeps the last one shown, so someone
// who uses the light look or Easy reading never sees a dark, small-text app while it starts.

import { act } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text, View } from 'react-native';

import Layout from '../../app/_layout';
import { secureStorage } from '../../src/auth/secureStorage';
import { openDb } from '../../src/db/open';
import { useTheme } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { stored } from '../i18n/fakeSecureStore';

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));
jest.mock('react-native-url-polyfill/auto', () => ({}));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('expo-secure-store', () => jest.requireActual('../i18n/fakeSecureStore').secureStoreMock);
jest.mock('../../src/auth/secureStorage', () => ({
  secureStorage: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('../../src/db/open', () => ({ takeFreshStart: () => false, openDb: jest.fn() }));

function Probe() {
  const { mode, easyReading } = useTheme();
  return (
    <View>
      <Text>{`${mode} ${easyReading ? 'easy' : 'plain'}`}</Text>
    </View>
  );
}

const routes = { _layout: Layout, index: Probe };

/** The account's database, with these settings saved in it. */
const database = (settings: Record<string, string>) =>
  ({
    run: jest.fn(),
    all: jest.fn(async () => []),
    first: jest.fn(async (_sql: string, args?: unknown[]) => {
      const value = settings[String(args?.[0])];
      return value === undefined ? null : { value };
    }),
    tx: jest.fn(),
    close: jest.fn(async () => undefined),
  }) as unknown as Awaited<ReturnType<typeof openDb>>;

beforeEach(() => {
  stored.clear();
  jest.mocked(secureStorage.getItem).mockResolvedValue(JSON.stringify({ user: { id: 'user-1' } }));
});

it('starts in the light look and Easy reading that were showing last time', async () => {
  jest.mocked(openDb).mockResolvedValue(database({ appearance: 'light', easyReading: 'on' }));
  const first = await renderRouter(routes, { initialUrl: '/' });
  await act(async () => jest.advanceTimersByTime(1000));
  expect(screen.getByText('light easy')).toBeTruthy();
  await first.unmount();

  // Next launch: the database is still opening, or has not yet given the saved look.
  jest.mocked(openDb).mockResolvedValue({
    ...database({}),
    first: jest.fn(() => new Promise<never>(() => undefined)),
  });
  await renderRouter(routes, { initialUrl: '/' });
  await act(async () => jest.advanceTimersByTime(1000));
  expect(screen.getByText('light easy')).toBeTruthy();
});

it("still goes by the account's own choice once it is read, so nobody inherits another's look", async () => {
  stored.set('appLook', JSON.stringify({ mode: 'light', easyReading: true }));
  jest.mocked(openDb).mockResolvedValue(database({}));
  await renderRouter(routes, { initialUrl: '/' });
  await act(async () => jest.advanceTimersByTime(1000));

  expect(screen.getByText('dark plain')).toBeTruthy();
});

it('starts dark when what was kept cannot be understood', async () => {
  stored.set('appLook', '{"mode":"purple"');
  jest.mocked(openDb).mockResolvedValue({ ...database({}), first: jest.fn(() => new Promise<never>(() => undefined)) });
  await renderRouter(routes, { initialUrl: '/' });
  await act(async () => jest.advanceTimersByTime(1000));

  expect(screen.getByText('dark plain')).toBeTruthy();
  expect(tokens.color.dark.bg).toBeTruthy();
});
