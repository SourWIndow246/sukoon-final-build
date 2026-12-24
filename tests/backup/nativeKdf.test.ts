// The backup's password step runs in the phone's own code when the app has it (seconds, not
// minutes), and in JavaScript otherwise. Both must give the same key, so either can open the other's file.

import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';

import { BACKUP_ITERATIONS, fromBase64, openBackup, sealBackup, STRONG_ITERATIONS, toBase64, utf8Bytes } from '../../src/backup/envelope';
import { nativeKdf, type NativeKdf } from '../../src/backup/nativeKdf';

jest.mock('../../src/backup/nativeKdf', () => ({ nativeKdf: jest.fn(() => null) }));
const native = jest.mocked(nativeKdf);

const fixedRandom = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 7 + 3) % 256);
const FAST = { iterations: 1000, random: fixedRandom };

/** A stand-in for the Kotlin module: PBKDF2-SHA256 over the bytes it is given, in base64. */
function fakeNative(): NativeKdf & { pbkdf2Sha256: jest.Mock } {
  return {
    pbkdf2Sha256: jest.fn(async (password: string, salt: string, iterations: number, length: number) =>
      toBase64(pbkdf2(sha256, fromBase64(password), fromBase64(salt), { c: iterations, dkLen: length })),
    ),
  };
}

afterEach(() => native.mockReturnValue(null));

describe('the backup password step', () => {
  it('uses the phone\'s own code when the app has it, passing the password as UTF-8 bytes', async () => {
    const kdf = fakeNative();
    native.mockReturnValue(kdf);
    const password = 'पासवर्ड correct horse';

    const text = await sealBackup('{"a":1}', password, FAST);

    expect(kdf.pbkdf2Sha256).toHaveBeenCalledWith(toBase64(utf8Bytes(password)), toBase64(fixedRandom(16)), 1000, 32);
    await expect(openBackup(text, password)).resolves.toBe('{"a":1}');
  });

  it('opens a file locked in JavaScript with the phone\'s own code, and the other way round', async () => {
    const lockedInJs = await sealBackup('{"from":"js"}', 'correct horse', FAST);
    native.mockReturnValue(fakeNative());
    const lockedNatively = await sealBackup('{"from":"native"}', 'correct horse', FAST);
    await expect(openBackup(lockedInJs, 'correct horse')).resolves.toBe('{"from":"js"}');

    native.mockReturnValue(null);
    await expect(openBackup(lockedNatively, 'correct horse')).resolves.toBe('{"from":"native"}');
  });

  it('falls back to JavaScript when the phone\'s own code fails', async () => {
    const kdf = fakeNative();
    kdf.pbkdf2Sha256.mockRejectedValue(new Error('native crashed'));
    native.mockReturnValue(kdf);

    const text = await sealBackup('{"a":1}', 'correct horse', FAST);

    native.mockReturnValue(null);
    await expect(openBackup(text, 'correct horse')).resolves.toBe('{"a":1}');
  });

  it('does not trust a key of the wrong length from the phone\'s own code', async () => {
    const kdf = fakeNative();
    kdf.pbkdf2Sha256.mockResolvedValue(toBase64(new Uint8Array(16)));
    native.mockReturnValue(kdf);

    const text = await sealBackup('{"a":1}', 'correct horse', FAST);

    native.mockReturnValue(null);
    await expect(openBackup(text, 'correct horse')).resolves.toBe('{"a":1}');
  });

  // The rounds are only counted here, not done: the stand-in answers with a key of its own.
  it('uses 600,000 rounds in the phone\'s own code, in a file older Sukoons call newer', async () => {
    const kdf = fakeNative();
    kdf.pbkdf2Sha256.mockResolvedValue(toBase64(new Uint8Array(32).fill(7)));
    native.mockReturnValue(kdf);

    const text = await sealBackup('{"a":1}', 'correct horse', { random: fixedRandom });

    expect(STRONG_ITERATIONS).toBe(600_000);
    expect(JSON.parse(text)).toMatchObject({ version: 2, iterations: 600_000 });
    await expect(openBackup(text, 'correct horse')).resolves.toBe('{"a":1}');
    expect(kdf.pbkdf2Sha256).toHaveBeenLastCalledWith(expect.any(String), expect.any(String), 600_000, 32);
  });

  it('goes back to the lighter file every Sukoon opens when the phone\'s own code cannot do it', async () => {
    const kdf = fakeNative();
    kdf.pbkdf2Sha256.mockRejectedValue(new Error('native crashed'));
    native.mockReturnValue(kdf);

    const text = await sealBackup('{"a":1}', 'correct horse', { random: fixedRandom });

    expect(JSON.parse(text)).toMatchObject({ version: 1, iterations: BACKUP_ITERATIONS });
  }, 60_000);

  it('still says the password is wrong when the phone\'s own code made the key', async () => {
    const text = await sealBackup('{"a":1}', 'correct horse', FAST);
    native.mockReturnValue(fakeNative());
    await expect(openBackup(text, 'wrong horse')).rejects.toMatchObject({ reason: 'password' });
  });
});
