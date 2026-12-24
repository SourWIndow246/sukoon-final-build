// The SessionProvider is the only thing that talks to Supabase auth. Everything below
// replaces @supabase/supabase-js and the saved-session store, so nothing touches the network.

import type { ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { createClient } from '@supabase/supabase-js';

import { SessionProvider, useSession } from '../../src/auth/SessionProvider';
import { secureStorage } from '../../src/auth/secureStorage';
import { AUTH_STORAGE_KEY } from '../../src/auth/supabase';
import { forgetAccountOnPhone } from '../../src/account/forgetOnPhone';
import { sweepPickerCache } from '../../src/prescriptions/photos';
import {
  clearGoogleCredentialState,
  isGoogleSignInAvailable,
  requestGoogleCredential,
} from '../../src/auth/googleSignIn';

type AuthListener = (event: string, session: { user: { id: string } } | null) => void;

const mockAuth = {
  signInWithOtp: jest.fn(),
  verifyOtp: jest.fn(),
  signInWithIdToken: jest.fn(),
  signOut: jest.fn(),
  onAuthStateChange: jest.fn(),
  startAutoRefresh: jest.fn(),
  stopAutoRefresh: jest.fn(),
};

const mockFunctions = { invoke: jest.fn() };

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({ auth: mockAuth, functions: mockFunctions })) }));
jest.mock('../../src/account/forgetOnPhone', () => ({ forgetAccountOnPhone: jest.fn(async () => undefined) }));
jest.mock('../../src/auth/googleSignIn', () => ({
  isGoogleSignInAvailable: jest.fn(),
  requestGoogleCredential: jest.fn(),
  clearGoogleCredentialState: jest.fn(),
}));
jest.mock('react-native-url-polyfill/auto', () => ({}));
jest.mock('../../src/prescriptions/photos', () => ({ sweepPickerCache: jest.fn() }));
jest.mock('../../src/auth/secureStorage', () => ({
  secureStorage: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));

const mockGetItem = secureStorage.getItem as jest.Mock;
const mockRemoveItem = secureStorage.removeItem as jest.Mock;

const NO_SIGNAL = "Couldn't reach the server. Check your internet and try again.";
const TOO_MANY = 'Too many tries. Please wait a minute, then try again.';
const BAD_EMAIL = "That email doesn't look right. Check it and try again.";
const NO_GOOGLE_ACCOUNT =
  "There's no Google account on this phone. Add one in your phone's Settings, or use email instead.";
const GOOGLE_FAILED = "Couldn't log in with Google. Please try again, or use email instead.";
const NOT_SET_UP = 'Logging in is not available in this version of Sukoon.';

let listener: AuthListener;
const unsubscribe = jest.fn();

/** An error shaped like the ones Supabase hands back. */
function authError(name: string, status: number, code?: string, message = 'raw server wording') {
  return Object.assign(new Error(message), { name, status, code });
}

function savedSession(userId: string) {
  mockGetItem.mockResolvedValue(JSON.stringify({ access_token: 'token', user: { id: userId } }));
}

function wrapper({ children }: { children: ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}

async function mountSession() {
  const view = await renderHook(() => useSession(), { wrapper });
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  return view;
}

beforeEach(() => {
  jest.resetAllMocks();
  (createClient as jest.Mock).mockReturnValue({ auth: mockAuth, functions: mockFunctions });
  (forgetAccountOnPhone as jest.Mock).mockResolvedValue(undefined);
  (isGoogleSignInAvailable as jest.Mock).mockReturnValue(false);
  (clearGoogleCredentialState as jest.Mock).mockResolvedValue(undefined);
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  mockGetItem.mockResolvedValue(null);
  mockRemoveItem.mockResolvedValue(undefined);
  mockAuth.signOut.mockResolvedValue({ error: null });
  mockAuth.onAuthStateChange.mockImplementation((callback: AuthListener) => {
    listener = callback;
    return { data: { subscription: { unsubscribe } } };
  });
});

afterAll(() => {
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
});

describe('useSession', () => {
  it('refuses to be used outside a SessionProvider', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useSession())).rejects.toThrow('SessionProvider');
    consoleError.mockRestore();
  });
});

describe('who is signed in', () => {
  it('starts loading, then reports nobody when no session is saved', async () => {
    let finishRead!: (saved: null) => void;
    mockGetItem.mockReturnValue(new Promise<null>((resolve) => (finishRead = resolve)));
    const view = await renderHook(() => useSession(), { wrapper });
    expect(view.result.current.loading).toBe(true);

    await act(async () => finishRead(null));
    expect(view.result.current.loading).toBe(false);
    expect(view.result.current.userId).toBeNull();
  });

  it('opens signed in from the saved session without waiting for the network', async () => {
    savedSession('user-1');
    // Supabase never calls back: offline, its renewal of an expired token is still retrying.
    const view = await mountSession();

    expect(view.result.current.userId).toBe('user-1');
  });

  it('keeps the saved account when Supabase reports no session just because it is offline', async () => {
    savedSession('user-1');
    const view = await mountSession();

    await act(async () => listener('INITIAL_SESSION', null));

    expect(view.result.current.userId).toBe('user-1');
  });

  it('follows sign-in and sign-out events', async () => {
    const view = await mountSession();

    await act(async () => listener('SIGNED_IN', { user: { id: 'user-2' } }));
    expect(view.result.current.userId).toBe('user-2');

    await act(async () => listener('SIGNED_OUT', null));
    expect(view.result.current.userId).toBeNull();
  });

  it('lets a Supabase event that arrives first beat the saved-session read', async () => {
    let finishRead!: (saved: string) => void;
    mockGetItem.mockReturnValue(new Promise<string>((resolve) => (finishRead = resolve)));
    const view = await renderHook(() => useSession(), { wrapper });

    await act(async () => listener('SIGNED_OUT', null)); // the saved session was found dead
    await act(async () => finishRead(JSON.stringify({ user: { id: 'stale-user' } })));

    expect(view.result.current.userId).toBeNull();
    expect(view.result.current.loading).toBe(false);
  });

  it('stops listening when it goes away', async () => {
    const view = await mountSession();
    await view.unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('opens signed out, without crashing, when the build has no Supabase settings', async () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    const view = await mountSession();

    expect(view.result.current.userId).toBeNull();
    expect(mockAuth.onAuthStateChange).not.toHaveBeenCalled();
  });
});

describe('sendCode', () => {
  it('asks Supabase to email a code to the cleaned-up address, creating the account if new', async () => {
    mockAuth.signInWithOtp.mockResolvedValue({ error: null });
    const view = await mountSession();

    await act(() => view.result.current.sendCode('  Papa@Home.In '));

    expect(mockAuth.signInWithOtp).toHaveBeenCalledWith({
      email: 'papa@home.in',
      options: { shouldCreateUser: true },
    });
  });

  it('turns away an address that is not one, without calling Supabase', async () => {
    const view = await mountSession();

    await expect(view.result.current.sendCode('papa at home')).rejects.toThrow(BAD_EMAIL);
    expect(mockAuth.signInWithOtp).not.toHaveBeenCalled();
  });

  it.each([
    ['no signal', authError('AuthRetryableFetchError', 0), NO_SIGNAL],
    ['too many emails', authError('AuthApiError', 429, 'over_email_send_rate_limit'), TOO_MANY],
    ['a rejected address', authError('AuthApiError', 422, 'validation_failed'), BAD_EMAIL],
    ['email codes switched off', authError('AuthApiError', 400, 'otp_disabled'), NOT_SET_UP],
    [
      'anything else',
      authError('AuthApiError', 500, 'unexpected_failure', 'SMTP exploded at 10.0.0.4'),
      "Couldn't send the code. Please try again.",
    ],
  ])('says it in plain words for %s', async (_label, failure, expected) => {
    mockAuth.signInWithOtp.mockResolvedValue({ error: failure });
    const view = await mountSession();

    await expect(view.result.current.sendCode('papa@home.in')).rejects.toThrow(new Error(expected));
  });

  it('says it in plain words when the call itself blows up', async () => {
    mockAuth.signInWithOtp.mockRejectedValue(new TypeError('Network request failed'));
    const view = await mountSession();

    await expect(view.result.current.sendCode('papa@home.in')).rejects.toThrow(
      "Couldn't send the code. Please try again.",
    );
  });

  it('fails with the set-up message when the build has no Supabase settings', async () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    const view = await mountSession();

    await expect(view.result.current.sendCode('papa@home.in')).rejects.toThrow(NOT_SET_UP);
  });
});

describe('verify', () => {
  it('checks the code, spaces removed, and signs the account in', async () => {
    mockAuth.verifyOtp.mockResolvedValue({
      data: { session: { user: { id: 'user-3' } }, user: { id: 'user-3' } },
      error: null,
    });
    const view = await mountSession();

    await act(() => view.result.current.verify(' Papa@Home.In', '123 456'));

    expect(mockAuth.verifyOtp).toHaveBeenCalledWith({ email: 'papa@home.in', token: '123456', type: 'email' });
    expect(view.result.current.userId).toBe('user-3');
  });

  it.each(['12345', '12345678901'])(
    'turns away a code of the wrong length (%s), without calling Supabase',
    async (code) => {
      const view = await mountSession();

      await expect(view.result.current.verify('papa@home.in', code)).rejects.toThrow(
        'Enter the full code from your email.',
      );
      expect(mockAuth.verifyOtp).not.toHaveBeenCalled();
    },
  );

  it.each(['12345678', '1234567890'])('checks a longer code (%s) as the project sends it', async (code) => {
    mockAuth.verifyOtp.mockResolvedValue({
      data: { session: { user: { id: 'user-8' } }, user: { id: 'user-8' } },
      error: null,
    });
    const view = await mountSession();

    await act(() => view.result.current.verify('papa@home.in', code));

    expect(mockAuth.verifyOtp).toHaveBeenCalledWith({ email: 'papa@home.in', token: code, type: 'email' });
    expect(view.result.current.userId).toBe('user-8');
  });

  it.each([
    ['no signal', authError('AuthRetryableFetchError', 0), NO_SIGNAL],
    [
      'a wrong or expired code',
      authError('AuthApiError', 403, 'otp_expired'),
      "That code didn't work. Check it, or ask for a new one.",
    ],
    ['too many tries', authError('AuthApiError', 429, 'over_request_rate_limit'), TOO_MANY],
    [
      'anything else',
      authError('AuthApiError', 500, undefined, 'database is on fire'),
      "Couldn't log you in. Please try again.",
    ],
  ])('says it in plain words for %s', async (_label, failure, expected) => {
    mockAuth.verifyOtp.mockResolvedValue({ data: { session: null, user: null }, error: failure });
    const view = await mountSession();

    await expect(view.result.current.verify('papa@home.in', '123456')).rejects.toThrow(new Error(expected));
    expect(view.result.current.userId).toBeNull();
  });

  it('does not sign in when Supabase accepts the code but returns no session', async () => {
    mockAuth.verifyOtp.mockResolvedValue({ data: { session: null, user: null }, error: null });
    const view = await mountSession();

    await expect(view.result.current.verify('papa@home.in', '123456')).rejects.toThrow(
      "Couldn't log you in. Please try again.",
    );
    expect(view.result.current.userId).toBeNull();
  });

  it('fails with the set-up message when the build has no Supabase settings', async () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    const view = await mountSession();

    await expect(view.result.current.verify('papa@home.in', '123456')).rejects.toThrow(NOT_SET_UP);
  });
});

describe('Google sign-in', () => {
  const pick = requestGoogleCredential as jest.Mock;

  it('is offered only when the build has the Google picker and Supabase is set up', async () => {
    (isGoogleSignInAvailable as jest.Mock).mockReturnValue(true);
    expect((await mountSession()).result.current.googleSignInAvailable).toBe(true);
  });

  it('is not offered when the build has no Google picker', async () => {
    expect((await mountSession()).result.current.googleSignInAvailable).toBe(false);
  });

  it('is not offered without Supabase settings, even with the picker', async () => {
    (isGoogleSignInAvailable as jest.Mock).mockReturnValue(true);
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    expect((await mountSession()).result.current.googleSignInAvailable).toBe(false);
  });

  it('signs in with provider google, the token and the raw nonce', async () => {
    pick.mockResolvedValue({ token: 'id-token', nonce: 'raw-nonce' });
    mockAuth.signInWithIdToken.mockResolvedValue({ data: { session: { user: { id: 'user-g' } } }, error: null });
    const view = await mountSession();

    await act(() => view.result.current.signInWithGoogle());

    expect(mockAuth.signInWithIdToken).toHaveBeenCalledWith({
      provider: 'google',
      token: 'id-token',
      nonce: 'raw-nonce',
    });
    expect(view.result.current.userId).toBe('user-g');
  });

  it('does nothing, with no error, when the picker is closed', async () => {
    pick.mockResolvedValue(null);
    const view = await mountSession();

    await act(() => view.result.current.signInWithGoogle());

    expect(mockAuth.signInWithIdToken).not.toHaveBeenCalled();
    expect(view.result.current.userId).toBeNull();
  });

  it('says so plainly when the phone has no Google account', async () => {
    pick.mockRejectedValue(Object.assign(new Error('native wording'), { code: 'ERR_NO_GOOGLE_ACCOUNT' }));
    const view = await mountSession();

    await expect(view.result.current.signInWithGoogle()).rejects.toThrow(NO_GOOGLE_ACCOUNT);
    expect(view.result.current.userId).toBeNull();
  });

  it('says there is no signal when the network fails', async () => {
    pick.mockResolvedValue({ token: 't', nonce: 'n' });
    mockAuth.signInWithIdToken.mockResolvedValue({ data: { session: null }, error: authError('AuthRetryableFetchError', 0) });
    const view = await mountSession();

    await expect(view.result.current.signInWithGoogle()).rejects.toThrow(NO_SIGNAL);
  });

  it('says it is not set up when the Google provider is switched off', async () => {
    pick.mockResolvedValue({ token: 't', nonce: 'n' });
    mockAuth.signInWithIdToken.mockResolvedValue({
      data: { session: null },
      error: authError('AuthApiError', 400, 'provider_disabled'),
    });
    const view = await mountSession();

    await expect(view.result.current.signInWithGoogle()).rejects.toThrow(NOT_SET_UP);
  });

  it('says too many tries on a rate limit', async () => {
    pick.mockResolvedValue({ token: 't', nonce: 'n' });
    mockAuth.signInWithIdToken.mockResolvedValue({ data: { session: null }, error: authError('AuthApiError', 429) });
    const view = await mountSession();

    await expect(view.result.current.signInWithGoogle()).rejects.toThrow(TOO_MANY);
  });

  it('never shows raw wording, from the server or from the phone', async () => {
    const view = await mountSession();

    pick.mockResolvedValue({ token: 't', nonce: 'n' });
    mockAuth.signInWithIdToken.mockResolvedValue({
      data: { session: null },
      error: authError('AuthApiError', 400, 'bad_id_token', 'Unacceptable audience in id_token'),
    });
    await expect(view.result.current.signInWithGoogle()).rejects.toThrow(GOOGLE_FAILED);

    pick.mockRejectedValue(new Error('GetCredentialException: raw native wording'));
    await expect(view.result.current.signInWithGoogle()).rejects.toThrow(GOOGLE_FAILED);

    mockAuth.signInWithIdToken.mockResolvedValue({ data: { session: null }, error: null });
    pick.mockResolvedValue({ token: 't', nonce: 'n' });
    await expect(view.result.current.signInWithGoogle()).rejects.toThrow(GOOGLE_FAILED);
    expect(view.result.current.userId).toBeNull();
  });

  it('fails with the set-up message when the build has no Supabase settings', async () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    const view = await mountSession();

    await expect(view.result.current.signInWithGoogle()).rejects.toThrow(NOT_SET_UP);
    expect(pick).not.toHaveBeenCalled();
  });
});

describe("the camera's copies of prescriptions", () => {
  it('go when someone leaves, however they leave, and not before', async () => {
    savedSession('user-1');
    const view = await mountSession();
    expect(sweepPickerCache).not.toHaveBeenCalled();

    await act(async () => listener('SIGNED_OUT', null));

    expect(view.result.current.userId).toBeNull();
    expect(sweepPickerCache).toHaveBeenCalledTimes(1);
    expect(sweepPickerCache).toHaveBeenCalledWith(undefined, 0); // all of them, however new
  });

  it('are left alone when nobody was signed in', async () => {
    await mountSession();

    expect(sweepPickerCache).not.toHaveBeenCalled();
  });
});

describe('signOut', () => {
  it('signs out of this phone and reports nobody', async () => {
    savedSession('user-1');
    const view = await mountSession();

    await act(() => view.result.current.signOut());

    expect(mockAuth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(mockRemoveItem).not.toHaveBeenCalled();
    expect(view.result.current.userId).toBeNull();
  });

  it('still signs out when Supabase cannot be reached, by clearing the saved session itself', async () => {
    savedSession('user-1');
    mockAuth.signOut.mockResolvedValue({ error: authError('AuthRetryableFetchError', 0) });
    const view = await mountSession();

    await act(() => view.result.current.signOut());

    expect(mockRemoveItem).toHaveBeenCalledWith(AUTH_STORAGE_KEY);
    expect(view.result.current.userId).toBeNull();
  });

  // With no signal Supabase would spend half a minute trying to renew a token that has run out.
  describe('when the saved token has run out', () => {
    const seconds = (fromNow: number) => Math.floor(Date.now() / 1000) + fromNow;
    const savedUntil = (expires_at: number) =>
      mockGetItem.mockResolvedValue(JSON.stringify({ access_token: 'token', expires_at, user: { id: 'user-1' } }));

    it('leaves at once, without asking Supabase', async () => {
      savedUntil(seconds(-60));
      const view = await mountSession();

      await act(() => view.result.current.signOut());

      expect(mockAuth.signOut).not.toHaveBeenCalled();
      expect(mockRemoveItem).toHaveBeenCalledWith(AUTH_STORAGE_KEY);
      expect(view.result.current.userId).toBeNull();
    });

    it('lets someone sign in again straight after', async () => {
      savedUntil(seconds(-60));
      const view = await mountSession();
      await act(() => view.result.current.signOut());

      mockAuth.verifyOtp.mockResolvedValue({ data: { session: { user: { id: 'user-2' } } }, error: null });
      await act(() => view.result.current.verify('papa@home.in', '123456'));

      expect(view.result.current.userId).toBe('user-2');
      expect(mockRemoveItem).toHaveBeenCalledTimes(1); // nothing left over clears the new session
    });

    it('goes the usual way while the token is still good', async () => {
      savedUntil(seconds(3600));
      const view = await mountSession();

      await act(() => view.result.current.signOut());

      expect(mockAuth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    });
  });

  it('makes Google ask again next time, and still finishes if that fails', async () => {
    savedSession('user-1');
    (clearGoogleCredentialState as jest.Mock).mockRejectedValue(new Error('native failure'));
    const view = await mountSession();

    await act(() => view.result.current.signOut());

    expect(clearGoogleCredentialState).toHaveBeenCalledTimes(1);
    expect(view.result.current.userId).toBeNull();
  });
});

describe('deleteAccount', () => {
  const forget = forgetAccountOnPhone as jest.Mock;

  /** An error shaped like supabase-js's functions errors. */
  function functionsError(name: string, status?: number) {
    return Object.assign(new Error('raw'), { name, context: status === undefined ? undefined : { status } });
  }

  it('deletes the account on the server, then everything of it on the phone, then signs out', async () => {
    savedSession('user-1');
    mockFunctions.invoke.mockResolvedValue({ data: { deleted: true }, error: null });
    const view = await mountSession();

    await act(() => view.result.current.deleteAccount());

    expect(mockFunctions.invoke).toHaveBeenCalledWith('delete-account', { method: 'POST' });
    expect(forget).toHaveBeenCalledWith('user-1');
    expect(mockRemoveItem).toHaveBeenCalledWith(AUTH_STORAGE_KEY);
    expect(view.result.current.userId).toBeNull();
    // The server's account is gone, so the phone's own sign-out is all that is left to do.
    expect(mockAuth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(clearGoogleCredentialState).toHaveBeenCalledTimes(1);
  });

  it('keeps everything, and says so plainly, when the server could not be reached', async () => {
    savedSession('user-1');
    mockFunctions.invoke.mockResolvedValue({ data: null, error: functionsError('FunctionsFetchError') });
    const view = await mountSession();

    await expect(act(() => view.result.current.deleteAccount())).rejects.toThrow(NO_SIGNAL);

    expect(forget).not.toHaveBeenCalled();
    expect(view.result.current.userId).toBe('user-1');
  });

  it('keeps everything when the server says no', async () => {
    savedSession('user-1');
    mockFunctions.invoke.mockResolvedValue({ data: null, error: functionsError('FunctionsHttpError', 502) });
    const view = await mountSession();

    await expect(act(() => view.result.current.deleteAccount())).rejects.toThrow(
      "Couldn't delete your account. Please try again.",
    );

    expect(forget).not.toHaveBeenCalled();
    expect(view.result.current.userId).toBe('user-1');
  });

  it('asks the person to sign in again when the server no longer knows the session', async () => {
    savedSession('user-1');
    mockFunctions.invoke.mockResolvedValue({ data: null, error: functionsError('FunctionsHttpError', 401) });
    const view = await mountSession();

    await expect(act(() => view.result.current.deleteAccount())).rejects.toThrow(
      'Please log out and sign in again, then delete your account.',
    );
    expect(forget).not.toHaveBeenCalled();
  });

  it('does nothing when nobody is signed in', async () => {
    const view = await mountSession();

    await expect(act(() => view.result.current.deleteAccount())).rejects.toThrow();
    expect(mockFunctions.invoke).not.toHaveBeenCalled();
  });
});

describe('token renewal', () => {
  it('renews tokens only while the app is in the foreground', async () => {
    let appStateChanged!: (state: AppStateStatus) => void;
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      appStateChanged = handler as (state: AppStateStatus) => void;
      return { remove };
    });
    const view = await mountSession();

    appStateChanged('background');
    expect(mockAuth.stopAutoRefresh).toHaveBeenCalledTimes(1);
    appStateChanged('active');
    expect(mockAuth.startAutoRefresh).toHaveBeenCalledTimes(1);

    await view.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
