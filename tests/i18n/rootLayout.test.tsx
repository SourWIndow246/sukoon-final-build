// The app's language in the real root layout: the account's saved language reaches the tab bar, and the
// error page, which replaces the layout and its providers, still speaks the language kept on the phone.
// Same set-up as tests/auth/themeAfterSignIn.test.tsx.

import { Text as NativeText } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import TabsLayout from '../../app/(tabs)/_layout';
import Chat from '../../app/(tabs)/chat';
import Family from '../../app/(tabs)/family';
import History from '../../app/(tabs)/history';
import Home from '../../app/(tabs)/home';
import Settings from '../../app/(tabs)/settings';
import Consent from '../../app/consent';
import Layout, { ErrorBoundary } from '../../app/_layout';
import Index from '../../app/index';
import SignIn from '../../app/sign-in';
import { secureStorage } from '../../src/auth/secureStorage';
import { useLang } from '../../src/i18n';
import { stored } from './fakeSecureStore';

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
jest.mock('expo-secure-store', () => jest.requireActual('./fakeSecureStore').secureStoreMock);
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
    first: jest.fn(async (_sql: string, args?: unknown[]) => (args?.[0] === 'language' ? { value: 'Hindi' } : null)),
    tx: jest.fn(),
    close: jest.fn(async () => undefined),
  })),
}));

// The error page's own words are still English, so its button stands in to say which language it was given.
jest.mock('../../src/ui/Button', () => {
  const actual = jest.requireActual('../../src/ui/Button');
  const Button = (props: { label: string }) =>
    props.label === 'Try again' ? <MockLanguageHere /> : <actual.Button {...props} />;
  return { ...actual, Button };
});
function MockLanguageHere() {
  return <NativeText testID="language">{useLang()}</NativeText>;
}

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

beforeEach(() => {
  stored.clear();
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  mockAuth.onAuthStateChange.mockImplementation(() => ({ data: { subscription: { unsubscribe: jest.fn() } } }));
  jest.mocked(secureStorage.getItem).mockResolvedValue(JSON.stringify({ user: { id: 'user-1' } }));
});

afterAll(() => {
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
});

describe("the app's language, in the real root layout", () => {
  it("shows the tabs in the signed-in account's saved language", async () => {
    await renderRouter(routes, { initialUrl: '/(tabs)/family' });
    expect((await screen.findAllByText('परिवार')).length).toBeGreaterThan(0);
  });

  it('gives the error page the language kept on the phone', async () => {
    stored.set('appLanguage', 'Hindi');
    const view = await render(<ErrorBoundary error={new Error('closed')} retry={async () => undefined} />);
    await act(async () => {});
    expect(view.getByTestId('language')).toHaveTextContent('Hindi');
  });
});
