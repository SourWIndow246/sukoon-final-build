/** @jest-environment node */
// The Supabase client is built from two build-time variables and must never be built
// (or crash the app) when they are missing. @supabase/supabase-js is replaced throughout:
// nothing here may touch the network.

import { createClient } from '@supabase/supabase-js';

import { AUTH_STORAGE_KEY, LOG_OUT_TIMEOUT_MS, appFetch, getSupabase, readCachedUserId, savedTokenHasRunOut } from '../../src/auth/supabase';
import { secureStorage } from '../../src/auth/secureStorage';

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({ auth: {} })) }));
jest.mock('react-native-url-polyfill/auto', () => ({}));
jest.mock('../../src/auth/secureStorage', () => ({
  secureStorage: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));

const mockCreateClient = createClient as jest.Mock;
const mockGetItem = secureStorage.getItem as jest.Mock;

const URL_VARIABLE = 'EXPO_PUBLIC_SUPABASE_URL';
const KEY_VARIABLE = 'EXPO_PUBLIC_SUPABASE_ANON_KEY';

beforeEach(() => {
  mockCreateClient.mockClear();
  mockGetItem.mockReset();
  delete process.env[URL_VARIABLE];
  delete process.env[KEY_VARIABLE];
});

describe('getSupabase', () => {
  it('is null, and builds nothing, when the URL is missing', () => {
    process.env[KEY_VARIABLE] = 'anon-key';
    expect(getSupabase()).toBeNull();
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it('is null when the anon key is missing', () => {
    process.env[URL_VARIABLE] = 'https://one.supabase.co';
    expect(getSupabase()).toBeNull();
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it('is null when a variable is empty, as an unfilled .env line is', () => {
    process.env[URL_VARIABLE] = '';
    process.env[KEY_VARIABLE] = '';
    expect(getSupabase()).toBeNull();
  });

  it('builds the client from the variables, with phone-safe session storage', () => {
    process.env[URL_VARIABLE] = 'https://two.supabase.co';
    process.env[KEY_VARIABLE] = 'anon-key-two';

    expect(getSupabase()).not.toBeNull();
    expect(mockCreateClient).toHaveBeenCalledWith('https://two.supabase.co', 'anon-key-two', {
      auth: {
        storage: secureStorage,
        storageKey: AUTH_STORAGE_KEY,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
      global: { fetch: appFetch },
    });
  });

  it('builds the client once and hands back the same one', () => {
    process.env[URL_VARIABLE] = 'https://three.supabase.co';
    process.env[KEY_VARIABLE] = 'anon-key-three';

    expect(getSupabase()).toBe(getSupabase());
    expect(mockCreateClient).toHaveBeenCalledTimes(1);
  });
});

describe('readCachedUserId', () => {
  it('reads the account id out of the stored session, with no network', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify({ access_token: 'x', user: { id: 'user-1' } }));

    expect(await readCachedUserId()).toBe('user-1');
    expect(mockGetItem).toHaveBeenCalledWith(AUTH_STORAGE_KEY);
  });

  it('is null when nothing is stored', async () => {
    mockGetItem.mockResolvedValue(null);
    expect(await readCachedUserId()).toBeNull();
  });

  it.each([
    ['not JSON', 'not json at all'],
    ['a session without a user', JSON.stringify({ access_token: 'x' })],
    ['a user without an id', JSON.stringify({ user: {} })],
    ['an id that is not text', JSON.stringify({ user: { id: 42 } })],
    ['an empty id', JSON.stringify({ user: { id: '' } })],
    ['an id that could escape into a file path', JSON.stringify({ user: { id: '../../other' } })],
  ])('is null for %s', async (_label, stored) => {
    mockGetItem.mockResolvedValue(stored);
    expect(await readCachedUserId()).toBeNull();
  });

  it('is null, not an error, when the store cannot be read', async () => {
    mockGetItem.mockRejectedValue(new Error('Keystore unavailable'));
    expect(await readCachedUserId()).toBeNull();
  });
});

describe('appFetch', () => {
  const realFetch = global.fetch;
  /** A server that never answers, and lets go when it is told to stop. */
  const silent = jest.fn(
    (_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('stopped')))),
  );

  beforeEach(() => {
    jest.useFakeTimers();
    silent.mockClear();
    global.fetch = silent as unknown as typeof fetch;
  });
  afterEach(() => {
    jest.useRealTimers();
    global.fetch = realFetch;
  });

  it('stops telling the server about a log out after a few seconds', async () => {
    const asked = appFetch('https://one.supabase.co/auth/v1/logout?scope=local', { method: 'POST' });
    const failed = expect(asked).rejects.toThrow('stopped');
    jest.advanceTimersByTime(LOG_OUT_TIMEOUT_MS);
    await failed;
  });

  it('leaves every other request as it is', () => {
    const init = { method: 'POST' };
    void appFetch('https://one.supabase.co/auth/v1/verify', init);
    expect(silent).toHaveBeenCalledWith('https://one.supabase.co/auth/v1/verify', init);
  });
});

describe('savedTokenHasRunOut', () => {
  const NOW = new Date('2026-10-29T12:00:00.000Z');
  const saved = (secondsLeft: number) =>
    mockGetItem.mockResolvedValue(JSON.stringify({ expires_at: NOW.getTime() / 1000 + secondsLeft }));

  it.each([
    [-1, true],
    [60, true], // Supabase renews in the last minute and a half
    [3600, false],
  ])('with %s seconds left: %s', async (secondsLeft, runOut) => {
    saved(secondsLeft);
    expect(await savedTokenHasRunOut(NOW)).toBe(runOut);
  });

  it('is no when nothing is saved, it says no time, or it cannot be read', async () => {
    mockGetItem.mockResolvedValue(null);
    expect(await savedTokenHasRunOut(NOW)).toBe(false);
    mockGetItem.mockResolvedValue(JSON.stringify({ user: { id: 'user-1' } }));
    expect(await savedTokenHasRunOut(NOW)).toBe(false);
    mockGetItem.mockRejectedValue(new Error('Keystore unavailable'));
    expect(await savedTokenHasRunOut(NOW)).toBe(false);
  });
});
