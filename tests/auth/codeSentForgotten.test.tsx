// The email a code went to is kept for ten minutes, but not once somebody is in: on a shared phone the next
// person must not find it. The real root layout, because the sign-in screen itself is gone the moment the
// account's database starts to open. Same set-up as themeAfterSignIn.test.tsx.

import { act, userEvent } from '@testing-library/react-native';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';

import TabsLayout from '../../app/(tabs)/_layout';
import Family from '../../app/(tabs)/family';
import Home from '../../app/(tabs)/home';
import Layout from '../../app/_layout';
import Index from '../../app/index';
import SignIn from '../../app/sign-in';
import { secureStorage } from '../../src/auth/secureStorage';
import { stored } from '../i18n/fakeSecureStore';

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
jest.mock('expo-secure-store', () => jest.requireActual('../i18n/fakeSecureStore').secureStoreMock);
jest.mock('../../src/auth/secureStorage', () => ({
  secureStorage: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('../../src/auth/consent', () => ({
  ...jest.requireActual('../../src/auth/consent'),
  hasConsented: jest.fn(async () => true),
}));
jest.mock('../../src/db/open', () => ({
  takeFreshStart: () => false,
  openDb: jest.fn(async () => ({
    run: jest.fn(),
    all: jest.fn(async () => []),
    first: jest.fn(async () => null),
    tx: jest.fn(),
    close: jest.fn(async () => undefined),
  })),
}));

const routes = {
  _layout: Layout,
  index: Index,
  'sign-in': SignIn,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/home': Home,
  '(tabs)/family': Family,
};

const EMAIL = 'papa@example.com';
let listener: AuthListener;

beforeEach(() => {
  stored.clear();
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  jest.mocked(secureStorage.getItem).mockResolvedValue(null);
  mockAuth.onAuthStateChange.mockImplementation((callback: AuthListener) => {
    listener = callback;
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  });
  stored.set('codeSentTo', JSON.stringify({ email: EMAIL, at: Date.now() - 60_000 }));
});

afterAll(() => {
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
});

async function outAgain() {
  await waitFor(() => expect(screen).toHavePathname('/family'));
  expect(stored.has('codeSentTo')).toBe(false);

  await act(async () => listener('SIGNED_OUT', null));

  await waitFor(() => expect(screen).toHavePathname('/sign-in'));
  expect(screen.getByLabelText('Email address')).toHaveProp('value', '');
  expect(screen.queryByText(new RegExp(EMAIL))).toBeNull();
}

describe('the email a code was sent to, in the real app', () => {
  it('is forgotten when Supabase says someone is in, and the next person starts from the beginning', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    expect(screen.getByText(new RegExp(EMAIL))).toBeOnTheScreen(); // still kept, at the code step

    await act(async () => listener('SIGNED_IN', { user: { id: 'user-1' } }));

    await outAgain();
  });

  it('is forgotten when the code is typed and accepted', async () => {
    mockAuth.verifyOtp.mockResolvedValue({ data: { session: { user: { id: 'user-1' } } }, error: null });
    await renderRouter(routes, { initialUrl: '/' });
    await waitFor(() => expect(screen).toHavePathname('/sign-in'));
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('Code from your email'), '12345678');
    await user.press(screen.getByRole('button', { name: 'Log in' }));

    await outAgain();
  });
});
