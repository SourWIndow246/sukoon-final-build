// Once the session is lost (a manual sign-out, or Supabase finding the refresh token dead and
// emitting SIGNED_OUT), the database goes away and any screen that still calls useDb() would
// throw. These tests run the real app/_layout.tsx, gate, sign-in screen and expo-router
// navigation, with a stand-in Supabase client and database, and check that the user is moved
// off every screen that needs an account, and that those screens never render without one.

import { Text } from 'react-native';
import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';

import Consent from '../../app/consent';
import Layout from '../../app/_layout';
import Index from '../../app/index';
import SignIn from '../../app/sign-in';
import { secureStorage } from '../../src/auth/secureStorage';
import { useSession } from '../../src/auth/SessionProvider';
import { useDb } from '../../src/db/DbProvider';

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
jest.mock('../../src/db/open', () => ({
  takeFreshStart: () => false, // nothing was set aside
  openDb: jest.fn(async () => ({
    run: jest.fn(),
    all: jest.fn(),
    first: jest.fn(),
    tx: jest.fn(),
    close: jest.fn().mockResolvedValue(undefined),
  })),
}));

const mockGetItem = secureStorage.getItem as jest.Mock;
let listener: AuthListener;

/** A screen that needs the database, as the Family screen will. */
const mockFamilyRendered = jest.fn();
function Family() {
  useDb(); // throws when nobody is signed in
  const { signOut } = useSession();
  mockFamilyRendered();
  return (
    <>
      <Text>Family screen</Text>
      <Text onPress={signOut}>Sign out now</Text>
    </>
  );
}

const routes = {
  _layout: Layout,
  index: Index,
  consent: Consent,
  'sign-in': SignIn,
  '(tabs)/family': Family,
};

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

describe('route guard', () => {
  it('opens a signed-in user on a screen that needs the database', async () => {
    savedSession('user-1');
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });

    await waitFor(() => expect(screen.getByText('Family screen')).toBeOnTheScreen());
  });

  it('moves the user to sign-in when Supabase reports the session gone, without the screen throwing', async () => {
    savedSession('user-1');
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });
    await waitFor(() => expect(screen.getByText('Family screen')).toBeOnTheScreen());

    await act(async () => listener('SIGNED_OUT', null));

    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    expect(screen.queryByText('Family screen')).not.toBeOnTheScreen();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('moves the user to sign-in after a manual sign-out', async () => {
    savedSession('user-1');
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });
    await waitFor(() => expect(screen.getByText('Sign out now')).toBeOnTheScreen());

    await fireEvent.press(screen.getByText('Sign out now'));

    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('sends a deep link to a protected screen to sign-in, never rendering it without an account', async () => {
    savedSession(null);
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });

    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    expect(mockFamilyRendered).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('renders nothing from a protected screen, and does not redirect, while the saved session is still being looked up', async () => {
    let finishLookup!: (saved: null) => void;
    mockGetItem.mockReturnValue(new Promise<null>((resolve) => (finishLookup = resolve)));
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });

    expect(screen.queryByText('Family screen')).not.toBeOnTheScreen();
    expect(screen).toHavePathname('/family'); // the (tabs) group is not part of the path

    await act(async () => finishLookup(null));

    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    expect(mockFamilyRendered).not.toHaveBeenCalled();
  });

  it('leaves the disclaimer reachable without an account', async () => {
    savedSession(null);
    mockHasConsented.mockResolvedValue(false);
    await renderRouter(routes, { initialUrl: '/' });

    await waitFor(() => expect(screen).toHavePathname('/consent'));
    expect(screen.getByText('Choose your language')).toBeOnTheScreen(); // its first question
  });
});
