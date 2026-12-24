// The one Supabase client. Its sign-in calls use the network, and so does the smart (AI) chat: with
// the person's consent, `care-chat` receives the conversation and the member's health details (never
// the name). Everything else, including every saved check-in, stays on the phone.

import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { secureStorage } from './secureStorage';

/** Where Supabase keeps the session inside `secureStorage`. */
export const AUTH_STORAGE_KEY = 'sukoon-auth';

/** The longest that telling the server about a log out may take. The phone is logged out either way. */
export const LOG_OUT_TIMEOUT_MS = 4_000;

/**
 * `fetch`, but a log out gives up after `LOG_OUT_TIMEOUT_MS`. The request itself has to end: a sign-out
 * that was only no longer waited for would finish later, and clear the session of whoever has signed in since.
 */
export const appFetch: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : 'url' in input ? input.url : String(input);
  if (!url.includes('/auth/v1/logout')) return fetch(input, init);
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), LOG_OUT_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: stop.signal });
  } finally {
    clearTimeout(timer);
  }
};

let built: { url: string; anonKey: string; client: SupabaseClient } | null = null;

/**
 * The client, built the first time it is asked for, or null when the build has no
 * `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Asking late (not at import)
 * keeps a build without them from crashing at start-up.
 */
export function getSupabase(): SupabaseClient | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  if (!built || built.url !== url || built.anonKey !== anonKey) {
    built = {
      url,
      anonKey,
      client: createClient(url, anonKey, {
        auth: {
          storage: secureStorage,
          storageKey: AUTH_STORAGE_KEY,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false, // there is no browser address to read a session from
        },
        global: { fetch: appFetch },
      }),
    };
  }
  return built.client;
}

/**
 * The id of the account saved on this phone, read straight from storage with no network.
 * Supabase's own getSession() would try to renew an expired token first, and with no signal
 * that keeps retrying for about half a minute and then reports nobody signed in. Reading the
 * saved session lets a returning user in at once, offline or not.
 * Anything unreadable, or an id that is not made of what a Supabase user id (a UUID) is made
 * of, counts as "nobody saved", which sends the user to sign in. The id becomes part of a
 * database file name, so it must not be trusted blindly.
 */
export async function readCachedUserId(): Promise<string | null> {
  try {
    const saved = await secureStorage.getItem(AUTH_STORAGE_KEY);
    if (saved === null) return null;
    const id = (JSON.parse(saved) as { user?: { id?: unknown } }).user?.id;
    return typeof id === 'string' && /^[A-Za-z0-9-]+$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Supabase renews a token this long before it runs out, so from then on it counts as run out. */
const RENEWS_BEFORE_MS = 90_000;

/**
 * Whether the saved token has run out. Supabase renews one like that before it does anything else, signing
 * out included, and with no signal it goes on trying for about half a minute.
 */
export async function savedTokenHasRunOut(now: Date = new Date()): Promise<boolean> {
  try {
    const saved = await secureStorage.getItem(AUTH_STORAGE_KEY);
    const endsAt = (JSON.parse(saved ?? '{}') as { expires_at?: unknown }).expires_at;
    return typeof endsAt === 'number' && endsAt * 1000 - now.getTime() < RENEWS_BEFORE_MS;
  } catch {
    return false;
  }
}
