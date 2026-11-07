// Who is signed in, and the four things a screen can do about it: ask for an emailed
// code, check the code, sign out, and delete the account. Every error thrown from here is already plain words a
// screen can show as it is.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { SupabaseClient } from '@supabase/supabase-js';

import { forgetAccountOnPhone } from '../account/forgetOnPhone';
import { isCode, isEmail, normaliseCode, normaliseEmail } from './emailRules';
import { secureStorage } from './secureStorage';
import { AUTH_STORAGE_KEY, NOT_SET_UP_MESSAGE, getSupabase, readCachedUserId } from './supabase';

export type SessionState = {
  /** The signed-in account's id, or null when nobody is signed in. */
  userId: string | null;
  /** True until the saved session has been looked up; decide nothing from `userId` before then. */
  loading: boolean;
  /** Email a sign-in code to the address (creating the account the first time). */
  sendCode(email: string): Promise<void>;
  /** Check the code from the email and sign in. */
  verify(email: string, code: string): Promise<void>;
  /** Sign out of this phone, even when there is no signal. */
  signOut(): Promise<void>;
  /**
   * Delete the account on the server, then everything of it on this phone, then sign out. Throws
   * plain words, and changes nothing, when the server could not delete it.
   */
  deleteAccount(): Promise<void>;
};

const NO_SIGNAL = "Couldn't reach the server. Check your internet and try again.";
const TOO_MANY = 'Too many tries. Please wait a minute, then try again.';
const BAD_EMAIL = "That email doesn't look right. Check it and try again.";
const BAD_CODE = 'Enter the full code from your email.';
const WRONG_CODE = "That code didn't work. Check it, or ask for a new one.";
const SEND_FAILED = "Couldn't send the code. Please try again.";
const VERIFY_FAILED = "Couldn't sign you in. Please try again.";
const DELETE_FAILED = "Couldn't delete your account. Please try again.";
const SIGN_IN_AGAIN = 'Please log out and sign in again, then delete your account.';

/** Supabase's error in words a person can act on; raw server wording never reaches the screen. */
function plainMessage(error: unknown, step: 'send' | 'verify'): string {
  const { name, status, code } = (typeof error === 'object' && error !== null ? error : {}) as {
    name?: string;
    status?: number;
    code?: string;
  };
  if (name === 'AuthRetryableFetchError') return NO_SIGNAL;
  if (status === 429 || code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return TOO_MANY;
  if (code === 'otp_disabled' || code === 'email_provider_disabled') return NOT_SET_UP_MESSAGE;
  if (step === 'send') return code === 'validation_failed' ? BAD_EMAIL : SEND_FAILED;
  return code === 'otp_expired' || status === 403 ? WRONG_CODE : VERIFY_FAILED;
}

function requireClient(): SupabaseClient {
  const client = getSupabase();
  if (!client) throw new Error(NOT_SET_UP_MESSAGE);
  return client;
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let heardFromSupabase = false;

    const listening = getSupabase()?.auth.onAuthStateChange((event, session) => {
      // Offline with an expired token Supabase reports "no session" at start-up although one
      // is saved; the saved session below is what lets that person in. A real sign-out or a
      // dead session arrives as SIGNED_OUT, which is acted on.
      if (event === 'INITIAL_SESSION' && session === null) return;
      heardFromSupabase = true;
      setUserId(session?.user.id ?? null);
    });

    void readCachedUserId().then((cachedId) => {
      if (cancelled) return;
      if (!heardFromSupabase) setUserId(cachedId); // an event that got here first knows better
      setLoading(false);
    });

    return () => {
      cancelled = true;
      listening?.data.subscription.unsubscribe();
    };
  }, []);

  // Supabase renews the access token on a timer; keep that to the time the app is on screen.
  useEffect(() => {
    const client = getSupabase();
    if (!client) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void client.auth.startAutoRefresh();
      else void client.auth.stopAutoRefresh();
    });
    return () => subscription.remove();
  }, []);

  const sendCode = useCallback(async (email: string) => {
    const client = requireClient();
    const address = normaliseEmail(email);
    if (!isEmail(address)) throw new Error(BAD_EMAIL);
    try {
      const { error } = await client.auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } });
      if (error) throw error;
    } catch (error) {
      throw new Error(plainMessage(error, 'send'));
    }
  }, []);

  const verify = useCallback(async (email: string, code: string) => {
    const client = requireClient();
    if (!isCode(code)) throw new Error(BAD_CODE);
    let signedInId: string;
    try {
      const { data, error } = await client.auth.verifyOtp({
        email: normaliseEmail(email),
        token: normaliseCode(code),
        type: 'email',
      });
      if (error) throw error;
      if (!data.session) throw new Error('The code was accepted but no session came back.');
      signedInId = data.session.user.id;
    } catch (error) {
      throw new Error(plainMessage(error, 'verify'));
    }
    setUserId(signedInId);
  }, []);

  const signOut = useCallback(async () => {
    const result = await getSupabase()?.auth.signOut({ scope: 'local' });
    // Signing out also tells the server, which fails without signal. The person must still be
    // able to leave, so the saved session is cleared here.
    if (!result || result.error) await secureStorage.removeItem(AUTH_STORAGE_KEY);
    setUserId(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    const client = requireClient();
    const id = userId;
    if (id === null) throw new Error(SIGN_IN_AGAIN);
    // delete-account checks the caller's own token and removes that account, and only that one.
    const { error } = await client.functions.invoke('delete-account', { method: 'POST' });
    if (error) {
      const { name, context } = error as { name?: string; context?: { status?: number } };
      if (name === 'FunctionsFetchError') throw new Error(NO_SIGNAL);
      throw new Error(context?.status === 401 ? SIGN_IN_AGAIN : DELETE_FAILED);
    }
    // The account is gone on the server: now this phone's copy of everything, then the session.
    await forgetAccountOnPhone(id);
    await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
    await secureStorage.removeItem(AUTH_STORAGE_KEY);
    setUserId(null);
  }, [userId]);

  const value = useMemo<SessionState>(
    () => ({ userId, loading, sendCode, verify, signOut, deleteAccount }),
    [userId, loading, sendCode, verify, signOut, deleteAccount],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used inside a SessionProvider');
  return session;
}
