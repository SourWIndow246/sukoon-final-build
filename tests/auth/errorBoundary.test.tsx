// Problems opening the account's database, in the real root layout. The error boundary (final review I4): when the account's database cannot be opened,
// DbProvider throws during render. The real root layout module (with its ErrorBoundary export), the
// real session provider and the real screens, with the database opener stood in for.

import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';

import TabsLayout from '../../app/(tabs)/_layout';
import Chat from '../../app/(tabs)/chat';
import Family from '../../app/(tabs)/family';
import History from '../../app/(tabs)/history';
import Home from '../../app/(tabs)/home';
import Settings from '../../app/(tabs)/settings';
import Consent from '../../app/consent';
import * as RootLayout from '../../app/_layout';
import Index from '../../app/index';
import SignIn from '../../app/sign-in';
import { secureStorage } from '../../src/auth/secureStorage';
import { openDb, takeFreshStart } from '../../src/db/open';
import { sweepPhotos } from '../../src/prescriptions/photos';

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
jest.mock('../../src/auth/consent', () => ({
  ...jest.requireActual('../../src/auth/consent'),
  hasConsented: jest.fn(async () => true),
}));

const workingDb = () => ({
  run: jest.fn(),
  all: jest.fn(async () => []),
  first: jest.fn(async () => null),
  tx: jest.fn(async (work: () => Promise<unknown>) => work()),
  close: jest.fn().mockResolvedValue(undefined),
});
jest.mock('../../src/prescriptions/photos', () => ({
  ...jest.requireActual('../../src/prescriptions/photos'),
  sweepPhotos: jest.fn(async () => undefined),
}));
jest.mock('../../src/db/open', () => ({ openDb: jest.fn(), takeFreshStart: jest.fn(() => false) }));

const routes = {
  _layout: RootLayout,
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

const PROBLEM = 'Something went wrong opening Sukoon.';
let consoleError: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  mockAuth.signOut.mockResolvedValue({ error: null });
  mockAuth.onAuthStateChange.mockImplementation(() => ({ data: { subscription: { unsubscribe: jest.fn() } } }));
  // Signed in on this phone already.
  (secureStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify({ user: { id: 'user-1' } }));
  // React reports a caught render error on the console; that is expected here.
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  consoleError.mockRestore();
});

afterAll(() => {
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
});

describe('the root error boundary', () => {
  it('is exported from the root layout', () => {
    expect(typeof RootLayout.ErrorBoundary).toBe('function');
  });

  it('shows plain words and two ways on, not a blank screen, when the database cannot open', async () => {
    jest.mocked(openDb).mockRejectedValue(new Error('file is not a database'));
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });

    expect(await screen.findByRole('header', { name: PROBLEM })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeOnTheScreen();
    expect(screen.queryByText('file is not a database')).not.toBeOnTheScreen(); // no raw error text
  });

  it('tries to open the database again on "Try again", and carries on once it opens', async () => {
    jest.mocked(openDb).mockRejectedValueOnce(new Error('busy')).mockResolvedValue(workingDb() as never);
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });
    await screen.findByRole('header', { name: PROBLEM });

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    });

    await waitFor(() => expect(screen.getByRole('header', { name: 'Who is not feeling well today?' })).toBeOnTheScreen());
    expect(screen.queryByText(PROBLEM)).not.toBeOnTheScreen();
    expect(openDb).toHaveBeenCalledTimes(2);
  });

  it('signs out of this phone on "Log out" and goes back to sign-in', async () => {
    jest.mocked(openDb).mockRejectedValue(new Error('file is not a database'));
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });
    await screen.findByRole('header', { name: PROBLEM });
    // After signing out, no session is saved any more.
    (secureStorage.getItem as jest.Mock).mockResolvedValue(null);

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
    });

    expect(mockAuth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    expect(screen.queryByText(PROBLEM)).not.toBeOnTheScreen();
  });
});

// Final review I5: an old database this phone could not read was set aside (see open.ts). The app
// says so once, in plain words, and carries on.
describe('starting fresh after an unreadable old database', () => {
  const FRESH = "We couldn't open old data on this phone, so Sukoon started fresh.";

  it('says so once, after the fresh database opens', async () => {
    jest.mocked(openDb).mockResolvedValue(workingDb() as never);
    jest.mocked(takeFreshStart).mockReturnValueOnce(true);
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });

    expect(await screen.findByText(FRESH)).toBeOnTheScreen();
    expect(takeFreshStart).toHaveBeenCalledWith('user-1');
    expect(screen.getByRole('header', { name: 'Who is not feeling well today?' })).toBeOnTheScreen();
  });

  it('says nothing when the database opened normally', async () => {
    jest.mocked(openDb).mockResolvedValue(workingDb() as never);
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });

    await waitFor(() => expect(screen.getByRole('header', { name: 'Who is not feeling well today?' })).toBeOnTheScreen());
    expect(takeFreshStart).toHaveBeenCalledWith('user-1');
    expect(screen.queryByText(FRESH)).not.toBeOnTheScreen();
  });
});

describe('tidying the prescription photos', () => {
  it("sweeps the signed-in account's photo folder once its database has opened", async () => {
    const db = workingDb();
    jest.mocked(openDb).mockResolvedValue(db as never);
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });

    await waitFor(() => expect(sweepPhotos).toHaveBeenCalledWith(expect.objectContaining({ run: db.run }), 'user-1'));
  });

  it('sweeps nothing when the database could not be opened', async () => {
    jest.mocked(openDb).mockRejectedValue(new Error('file is not a database'));
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });
    await screen.findByRole('header', { name: PROBLEM });

    expect(sweepPhotos).not.toHaveBeenCalled();
  });
});
