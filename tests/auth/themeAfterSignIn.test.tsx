// The saved Dark / Light / Phone choice comes back when a person signs in: the real root layout,
// the real session provider and the real ThemeSync, with the database stood in for by a mock that
// has "light" saved. Same set-up as tabsGuard.test.tsx.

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
import { tokens } from '../../src/theme/tokens';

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

// What each account has saved as its `appearance`; the database the app opens answers from it.
const mockSaved: Record<string, string | undefined> = {};
const mockRun = jest.fn();
jest.mock('../../src/db/open', () => ({
  takeFreshStart: () => false, // nothing was set aside
  openDb: jest.fn(async (userId: string) => ({
    run: mockRun,
    all: jest.fn(async () => []),
    first: jest.fn(async (_sql: string, args?: unknown[]) => {
      const saved = args?.[0] === 'appearance' ? mockSaved[userId] : undefined;
      return saved === undefined ? null : { value: saved };
    }),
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

const FAMILY_HEADING = 'Who is not feeling well today?';
let listener: AuthListener;
let consoleError: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockSaved)) delete mockSaved[key];
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  mockHasConsented.mockResolvedValue(true);
  mockAuth.signOut.mockResolvedValue({ error: null });
  mockAuth.onAuthStateChange.mockImplementation((callback: AuthListener) => {
    listener = callback;
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  });
  consoleError = jest.spyOn(console, 'error');
});

afterEach(() => {
  consoleError.mockRestore();
});

afterAll(() => {
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
});

const familyHeading = () => screen.getByRole('header', { name: FAMILY_HEADING });

describe('the saved appearance, in the real app', () => {
  it('is applied once a signed-in person is let in', async () => {
    mockSaved['user-1'] = 'light';
    (secureStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify({ user: { id: 'user-1' } }));
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });

    await waitFor(() => expect(familyHeading()).toHaveStyle({ color: tokens.color.light.text }));
    expect(mockRun).not.toHaveBeenCalled(); // restoring a choice never writes it back
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('is applied after signing in, having started on the default dark', async () => {
    mockSaved['user-1'] = 'light';
    (secureStorage.getItem as jest.Mock).mockResolvedValue(null);
    await renderRouter(routes, { initialUrl: '/' });
    await waitFor(() => expect(screen).toHavePathname('/sign-in'));

    await act(async () => listener('SIGNED_IN', { user: { id: 'user-1' } }));

    await waitFor(() => expect(familyHeading()).toHaveStyle({ color: tokens.color.light.text }));
    expect(mockRun).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('stays dark for an account that has saved nothing', async () => {
    (secureStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify({ user: { id: 'user-2' } }));
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });

    await waitFor(() => expect(familyHeading()).toBeOnTheScreen());
    expect(familyHeading()).toHaveStyle({ color: tokens.color.dark.text });
  });

  it('gives the next person on the phone their own look, not the last one', async () => {
    mockSaved['user-1'] = 'light';
    (secureStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify({ user: { id: 'user-1' } }));
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });
    await waitFor(() => expect(familyHeading()).toHaveStyle({ color: tokens.color.light.text }));

    await act(async () => listener('SIGNED_OUT', null));
    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    await act(async () => listener('SIGNED_IN', { user: { id: 'user-2' } }));

    await waitFor(() => expect(familyHeading()).toHaveStyle({ color: tokens.color.dark.text }));
    expect(consoleError).not.toHaveBeenCalled();
  });
});
