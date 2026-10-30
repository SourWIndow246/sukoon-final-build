// Signing out from Settings, end to end: the real root layout, the real session provider, the real
// route guard and the real Settings tab. Settings only asks the session to sign out. It does not
// navigate; the guard sees the session end and sends the app to sign-in. Same set-up as
// tabsGuard.test.tsx.

import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';

import TabsLayout from '../../app/(tabs)/_layout';
import Chat from '../../app/(tabs)/chat';
import Family from '../../app/(tabs)/family';
import History from '../../app/(tabs)/history';
import Home from '../../app/(tabs)/home';
import Settings from '../../app/(tabs)/settings';
import Consent from '../../app/consent';
import Layout from '../../app/_layout';
import Index from '../../app/index';
import SignIn from '../../app/sign-in';
import { secureStorage } from '../../src/auth/secureStorage';
import { deleted, files, resetFiles } from '../export/fakeFileSystem';

const mockAuth = {
  signInWithOtp: jest.fn(),
  verifyOtp: jest.fn(),
  signOut: jest.fn(),
  onAuthStateChange: jest.fn(),
  startAutoRefresh: jest.fn(),
  stopAutoRefresh: jest.fn(),
};

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({ auth: mockAuth })) }));
jest.mock('react-native-url-polyfill/auto', () => ({}));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('../../src/auth/secureStorage', () => ({
  secureStorage: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));
const mockHasConsented = jest.fn();
jest.mock('../../src/auth/consent', () => ({
  ...jest.requireActual('../../src/auth/consent'),
  hasConsented: () => mockHasConsented(),
}));
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
// A nearly empty database: Settings reads its choices from it and finds none saved yet. The one
// thing it can have saved is the list of report PDFs Sukoon made (`mockReports`).
let mockReports: string[] = [];
const mockRun = jest.fn();
jest.mock('../../src/db/open', () => ({
  takeFreshStart: () => false, // nothing was set aside
  openDb: jest.fn(async () => ({
    run: mockRun,
    all: jest.fn(async () => []),
    first: jest.fn(async (_sql: string, args?: unknown[]) =>
      args?.[0] === 'reportFiles' ? { value: JSON.stringify(mockReports) } : null,
    ),
    tx: jest.fn(),
    close: jest.fn().mockResolvedValue(undefined),
  })),
}));

const routes = {
  _layout: Layout,
  index: Index,
  consent: Consent,
  'sign-in': SignIn,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/home': Home,
  '(tabs)/family': Family,
  '(tabs)/chat': Chat,
  '(tabs)/history': History,
  '(tabs)/settings': Settings,
};

let consoleError: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  resetFiles();
  mockReports = [];
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  mockHasConsented.mockResolvedValue(true);
  (secureStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify({ user: { id: 'user-1' } }));
  mockAuth.signOut.mockResolvedValue({ error: null });
  mockAuth.onAuthStateChange.mockImplementation(() => ({ data: { subscription: { unsubscribe: jest.fn() } } }));
  // A screen that throws makes React report the error; none of these tests should see one.
  consoleError = jest.spyOn(console, 'error');
});

afterEach(() => {
  consoleError.mockRestore();
});

afterAll(() => {
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
});

// By the tab bar, as a person does. (The app opens on Family; opening the navigator again once the
// database is ready starts it from the gate, so a deep link straight to Settings would not stay.)
async function openSettings() {
  await renderRouter(routes, { initialUrl: '/(tabs)/family' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Settings' }));
  await screen.findByRole('header', { name: 'Settings' });
}

describe('Settings: Sign out, with the real route guard', () => {
  it('lands on the sign-in screen once the person confirms, with no navigation from Settings', async () => {
    await openSettings();

    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Yes, sign out' }));

    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
    expect(mockAuth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    // The tabs, and the Settings screen with them, are gone, and nothing in them read a database that is closed.
    expect(screen.queryByRole('header', { name: 'Settings' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('tab', { name: 'Settings' })).not.toBeOnTheScreen();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('deletes the report PDF it made on the way out, so the next account never inherits it', async () => {
    const report = 'file:///cache/Print/report-1.pdf';
    files.add(report);
    mockReports = [report];
    await openSettings();

    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Yes, sign out' }));

    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    expect(deleted).toEqual([report]);
    expect(files.has(report)).toBe(false);
    // The list was emptied too, in the database that was still open.
    expect(mockRun).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO settings'), ['reportFiles', '[]']);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('stays on Settings, still signed in, when the person says no', async () => {
    await openSettings();

    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'No, stay signed in' }));

    await waitFor(() =>
      expect(screen.queryByText("Sign out of Sukoon? Your family's data stays on this phone.")).not.toBeOnTheScreen(),
    );
    expect(screen).toHavePathname('/settings');
    expect(mockAuth.signOut).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });
});
