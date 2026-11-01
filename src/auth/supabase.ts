// The one Supabase client. Its sign-in calls use the network, and so does the smart (AI) chat: with
// the person's consent, `care-chat` receives the conversation and the member's health details (never
// the name). Everything else, including every saved check-in, stays on the phone.

import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { secureStorage } from './secureStorage';

/** Where Supabase keeps the session inside `secureStorage`. */
export const AUTH_STORAGE_KEY = 'sukoon-auth';

/** Shown instead of crashing when the build has no Supabase address or key. */
export const NOT_SET_UP_MESSAGE = "Sign-in isn't set up on this build yet.";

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
