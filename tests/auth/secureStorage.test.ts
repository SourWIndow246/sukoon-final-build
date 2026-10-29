/** @jest-environment node */
// SecureStore holds values of about 2 KB at most, and a Supabase session is larger. These
// tests run the adapter on an in-memory stand-in that, like the real thing, refuses a value
// over 2048 bytes (so a piece that is too big fails here rather than on a phone) and keeps
// text as UTF-8 (so half of an emoji comes back damaged).

import { secureStorage } from '../../src/auth/secureStorage';

const SECURE_STORE_LIMIT_BYTES = 2048;
const KEY = 'sukoon-auth';

const mockStore = new Map<string, string>();
let mockFailOn: ((name: string) => boolean) | null = null;

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (name: string) => {
    await Promise.resolve();
    return mockStore.get(name) ?? null;
  }),
  setItemAsync: jest.fn(async (name: string, value: string) => {
    await Promise.resolve();
    if (mockFailOn?.(name)) throw new Error('SecureStore write failed');
    if (Buffer.byteLength(value, 'utf8') > SECURE_STORE_LIMIT_BYTES) {
      throw new Error(`Value of ${name} is over the SecureStore limit`);
    }
    mockStore.set(name, Buffer.from(value, 'utf8').toString('utf8'));
  }),
  deleteItemAsync: jest.fn(async (name: string) => {
    await Promise.resolve();
    mockStore.delete(name);
  }),
}));

/** A recognisable value of the given length, so a mixed-up chunk shows. */
function textOfLength(length: number): string {
  return Array.from({ length }, (_, i) => String.fromCharCode(97 + (i % 26))).join('');
}

beforeEach(() => {
  mockStore.clear();
  mockFailOn = null;
});

describe('secureStorage', () => {
  it('returns null for a key that was never stored', async () => {
    expect(await secureStorage.getItem(KEY)).toBeNull();
  });

  it('round-trips a small value', async () => {
    await secureStorage.setItem(KEY, '{"a":1}');
    expect(await secureStorage.getItem(KEY)).toBe('{"a":1}');
  });

  it('round-trips a 10 kB value, with no single stored piece over the limit', async () => {
    const value = textOfLength(10_000);
    await secureStorage.setItem(KEY, value);

    expect(await secureStorage.getItem(KEY)).toBe(value);
    expect(mockStore.size).toBeGreaterThan(2);
    for (const stored of mockStore.values()) {
      expect(Buffer.byteLength(stored, 'utf8')).toBeLessThanOrEqual(SECURE_STORE_LIMIT_BYTES);
    }
  });

  it('round-trips non-ASCII text, whatever the offset of an emoji against a chunk edge', async () => {
    for (let offset = 0; offset < 4; offset++) {
      const value = 'a'.repeat(offset) + 'नमस्ते 😀 '.repeat(1500);
      await secureStorage.setItem(KEY, value);
      expect(await secureStorage.getItem(KEY)).toBe(value);
    }
  });

  it('removes everything it stored', async () => {
    await secureStorage.setItem(KEY, textOfLength(10_000));
    await secureStorage.removeItem(KEY);

    expect(await secureStorage.getItem(KEY)).toBeNull();
    expect(mockStore.size).toBe(0);
  });

  it('removing a key that was never stored is harmless', async () => {
    await expect(secureStorage.removeItem(KEY)).resolves.toBeUndefined();
  });

  it('overwriting with a shorter value leaves no stale pieces behind', async () => {
    await secureStorage.setItem(KEY, textOfLength(10_000));
    await secureStorage.setItem(KEY, 'short');

    expect(await secureStorage.getItem(KEY)).toBe('short');
    // the one piece of text plus the note saying where it is
    expect(mockStore.size).toBe(2);
  });

  it('overwriting with a longer value reads back the new value only', async () => {
    await secureStorage.setItem(KEY, 'short');
    const longer = textOfLength(10_000);
    await secureStorage.setItem(KEY, longer);

    expect(await secureStorage.getItem(KEY)).toBe(longer);
  });

  it('does not grow when the same key is written again and again', async () => {
    await secureStorage.setItem(KEY, textOfLength(5_000));
    const sizeAfterFirst = mockStore.size;
    for (let i = 0; i < 5; i++) await secureStorage.setItem(KEY, textOfLength(5_000 - i));

    expect(mockStore.size).toBe(sizeAfterFirst);
  });

  it('keeps the old value when a write fails part-way through', async () => {
    const before = textOfLength(5_000);
    await secureStorage.setItem(KEY, before);
    const sizeBefore = mockStore.size;

    let writes = 0;
    mockFailOn = () => ++writes === 3; // the third piece of the next write fails
    await expect(secureStorage.setItem(KEY, textOfLength(6_000).toUpperCase())).rejects.toThrow('write failed');
    mockFailOn = null;

    expect(await secureStorage.getItem(KEY)).toBe(before);
    expect(mockStore.size).toBe(sizeBefore); // the pieces of the failed write were cleaned up
  });

  it('reads a value whose pieces are damaged or missing as absent rather than throwing', async () => {
    await secureStorage.setItem(KEY, textOfLength(5_000));
    const aPiece = [...mockStore.keys()].find((name) => !name.endsWith('.meta'));
    mockStore.delete(aPiece as string);

    expect(await secureStorage.getItem(KEY)).toBeNull();
  });

  it('takes overlapping writes in turn, so the last one wins and nothing is left over', async () => {
    const first = textOfLength(10_000);
    const second = 'second';
    await Promise.all([secureStorage.setItem(KEY, first), secureStorage.setItem(KEY, second)]);

    expect(await secureStorage.getItem(KEY)).toBe(second);
    expect(mockStore.size).toBe(2);
  });

  it('never shows half of an update to a read that overlaps it', async () => {
    const before = textOfLength(5_000);
    const after = textOfLength(5_000).toUpperCase();
    await secureStorage.setItem(KEY, before);

    const [, read] = await Promise.all([secureStorage.setItem(KEY, after), secureStorage.getItem(KEY)]);

    expect([before, after]).toContain(read);
  });
});
