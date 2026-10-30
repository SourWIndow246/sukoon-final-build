/** @jest-environment node */
// The Supabase client is built from two build-time variables and must never be built
// (or crash the app) when they are missing. @supabase/supabase-js is replaced throughout:
// nothing here may touch the network.

import { createClient } from '@supabase/supabase-js';

import { AUTH_STORAGE_KEY, getSupabase, readCachedUserId } from '../../src/auth/supabase';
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
