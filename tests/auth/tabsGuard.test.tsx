// The route guard wraps each screen of the root navigator, and the tabs live one level down,
// inside the "(tabs)" screen. These tests run the real root layout, the real tab layout and
// the real Family screen to prove the guard still covers a tab: signed in, the tab shows;
// the moment the session is gone, the whole tab area is replaced by the sign-in screen and
// nothing in it calls useDb() without a database.
// Same set-up as routeGuard.test.tsx.

import { act } from '@testing-library/react-native';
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

type AuthListener = (event: string, session: { user: { id: string } } | null) => void;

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
// An empty database: the Family and Home tabs read it and find nobody yet.
jest.mock('../../src/db/open', () => ({
  takeFreshStart: () => false, // nothing was set aside
  openDb: jest.fn(async () => ({
    run: jest.fn(),
    all: jest.fn(async () => []),
    first: jest.fn(async () => null),
    tx: jest.fn(),
    close: jest.fn().mockResolvedValue(undefined),
  })),
}));

const mockGetItem = secureStorage.getItem as jest.Mock;
let listener: AuthListener;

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

const FAMILY_HEADING = 'Who is not feeling well today?';

function savedSession(userId: string | null) {
  mockGetItem.mockResolvedValue(userId === null ? null : JSON.stringify({ user: { id: userId } }));
}

let consoleError: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  mockHasConsented.mockResolvedValue(true);
  mockAuth.signOut.mockResolvedValue({ error: null });
  mockAuth.onAuthStateChange.mockImplementation((callback: AuthListener) => {
    listener = callback;
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  });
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

describe('route guard around the nested tabs', () => {
  it('shows a tab, inside its tab bar, to a signed-in user', async () => {
    savedSession('user-1');
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });

    await waitFor(() => expect(screen.getByRole('header', { name: FAMILY_HEADING })).toBeOnTheScreen());
    expect(screen.getByRole('tab', { name: 'Family' })).toBeSelected();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('moves the user to sign-in when the session is lost, with no tab left on show and no useDb() throw', async () => {
    savedSession('user-1');
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });
    await waitFor(() => expect(screen.getByRole('header', { name: FAMILY_HEADING })).toBeOnTheScreen());

    await act(async () => listener('SIGNED_OUT', null));

    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    expect(screen.queryByRole('header', { name: FAMILY_HEADING })).not.toBeOnTheScreen();
    expect(screen.queryByRole('tab', { name: 'Family' })).not.toBeOnTheScreen();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('sends a deep link to a tab to sign-in when nobody is signed in, without ever showing the tab', async () => {
    savedSession(null);
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });

    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    expect(screen.queryByRole('header', { name: FAMILY_HEADING })).not.toBeOnTheScreen();
    expect(screen.queryByRole('tab', { name: 'Family' })).not.toBeOnTheScreen();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('guards every tab, not just the first: a signed-out deep link to History also lands on sign-in', async () => {
    savedSession(null);
    await renderRouter(routes, { initialUrl: '/(tabs)/history' });

    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    expect(screen.queryByRole('tab', { name: 'History' })).not.toBeOnTheScreen();
    expect(consoleError).not.toHaveBeenCalled();
  });
});
