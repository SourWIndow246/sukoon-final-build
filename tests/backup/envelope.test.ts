/** @jest-environment node */
// The backup file's lock: AES-256-GCM with a key made from the person's password (PBKDF2-SHA256).
// What goes in comes out only with the same password, and any change to the file is caught.

import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';

import { BackupError, fromBase64, openBackup, readEnvelope, sealBackup, toBase64, utf8Bytes, utf8Text, BACKUP_ITERATIONS } from '../../src/backup/envelope';

// A fixed "random" source, so a test can repeat a file exactly. Iterations are lowered for speed;
// the real number is checked separately.
const fixedRandom = (n: number) => new Uint8Array(n).map((_, i) => (i * 37 + 11) % 256);
const FAST = { iterations: 1000, random: fixedRandom };

describe('the backup lock', () => {
  it('opens with the same password and gives back exactly what went in', async () => {
    const text = JSON.stringify({ members: [{ id: 'papa', name: 'पापा' }] });
    const file = await sealBackup(text, 'correct horse', FAST);
    await expect(openBackup(file, 'correct horse')).resolves.toBe(text);
  });

  it('writes the agreed envelope, with nothing readable inside', async () => {
    const file = await sealBackup('{"members":[{"name":"Sunita"}]}', 'correct horse', FAST);
    const envelope = JSON.parse(file);
    expect(envelope).toMatchObject({ format: 'sukoon-backup', version: 1, kdf: 'pbkdf2-sha256', iterations: 1000 });
    expect(typeof envelope.salt).toBe('string');
    expect(typeof envelope.nonce).toBe('string');
    expect(file).not.toContain('Sunita');
  });

  it('uses 210,000 iterations unless told otherwise', () => {
    expect(BACKUP_ITERATIONS).toBe(210_000);
  });

  it('refuses a wrong password', async () => {
    const file = await sealBackup('{}', 'correct horse', FAST);
    await expect(openBackup(file, 'wrong horse')).rejects.toMatchObject({ reason: 'password' });
  });

  it('refuses a file that was changed', async () => {
    const envelope = JSON.parse(await sealBackup('{"a":1}', 'correct horse', FAST));
    const data = Buffer.from(envelope.data, 'base64');
    data[0] ^= 1;
    const changed = JSON.stringify({ ...envelope, data: data.toString('base64') });
    await expect(openBackup(changed, 'correct horse')).rejects.toBeInstanceOf(BackupError);
  });

  it('says a backup from a newer Sukoon is newer, and anything else is not a backup', async () => {
    const envelope = JSON.parse(await sealBackup('{}', 'correct horse', FAST));
    await expect(openBackup(JSON.stringify({ ...envelope, version: 3 }), 'correct horse')).rejects.toMatchObject({
      reason: 'newer',
    });
    await expect(openBackup('not a backup', 'x')).rejects.toMatchObject({ reason: 'damaged' });
    await expect(openBackup('{"format":"something-else"}', 'x')).rejects.toMatchObject({ reason: 'damaged' });
  });

  it('can tell a file that is no backup before a password is asked for', async () => {
    const file = await sealBackup('{}', 'correct horse', FAST);
    expect(readEnvelope(file)).toMatchObject({ format: 'sukoon-backup', iterations: 1000 });
    expect(() => readEnvelope('a photo')).toThrow(BackupError);
    expect(() => readEnvelope('null')).toThrow(BackupError);
  });

  it('still opens a backup locked long ago with a password that would be refused today', async () => {
    const file = await sealBackup('{"old":true}', '12345678', FAST);
    await expect(openBackup(file, '12345678')).resolves.toBe('{"old":true}');
  });

  // खिड़की on two keyboards: ड़ as one character, or as ड and a dot. They look the same.
  const ONE = 'नीम चाय खि\u095cकी';
  const TWO = 'नीम चाय खि\u0921\u093cकी';

  it.each([
    [ONE, TWO],
    [TWO, ONE],
  ])('opens with the same Hindi password from another keyboard', async (made, typed) => {
    expect(made).not.toBe(typed);
    const file = await sealBackup('{}', made, FAST);
    await expect(openBackup(file, typed)).resolves.toBe('{}');
  });

  it('still opens an older file, locked with the password exactly as it was typed', async () => {
    const envelope = JSON.parse(await sealBackup('{}', 'x', FAST));
    const unb64 = (text: string) => new Uint8Array(Buffer.from(text, 'base64'));
    const key = pbkdf2(sha256, utf8Bytes(ONE), unb64(envelope.salt), { c: 1000, dkLen: 32 });
    const old = JSON.stringify({ ...envelope, data: toBase64(gcm(key, unb64(envelope.nonce)).encrypt(utf8Bytes('{"old":1}'))) });
    await expect(openBackup(old, ONE)).resolves.toBe('{"old":1}');
    await expect(openBackup(old, 'नीम')).rejects.toMatchObject({ reason: 'password' });
  });

  it("keeps Hindi, Hinglish and emoji exactly, without the engine's text decoder", async () => {
    const decoder = globalThis.TextDecoder;
    const encoder = globalThis.TextEncoder;
    const text = JSON.stringify({ note: 'पापा को बुखार 🙏 — chakkar' });
    try {
      // @ts-expect-error: the phone's engine may not have them
      delete globalThis.TextDecoder;
      // @ts-expect-error: the phone's engine may not have them
      delete globalThis.TextEncoder;
      const file = await sealBackup(text, 'correct horse', FAST);
      await expect(openBackup(file, 'correct horse')).resolves.toBe(text);
    } finally {
      globalThis.TextDecoder = decoder;
      globalThis.TextEncoder = encoder;
    }
  });

  it('refuses a file that asks for far more rounds than Sukoon uses', async () => {
    const envelope = JSON.parse(await sealBackup('{}', 'correct horse', FAST));
    await expect(openBackup(JSON.stringify({ ...envelope, iterations: 5_000_000 }), 'correct horse')).rejects.toMatchObject({ reason: 'damaged' });
  });
});

// A family with many prescription photos makes a backup of tens of megabytes. Each step writes into
// memory of the right size at once, so nothing here may depend on small inputs.
describe('large backups', () => {
  const mixed = 'पापा को बुखार 🙏 — chakkar "é" \u0000\u007f\u0080\u07ff\u0800\uffff';

  it('writes exactly the bytes and base64 every other program writes', () => {
    for (const text of ['', 'a', 'ab', 'abc', mixed, mixed.repeat(3000)]) {
      const bytes = utf8Bytes(text);
      expect(Buffer.from(bytes).equals(Buffer.from(text, 'utf8'))).toBe(true);
      expect(toBase64(bytes)).toBe(Buffer.from(text, 'utf8').toString('base64'));
      expect(Buffer.from(fromBase64(toBase64(bytes))).equals(Buffer.from(bytes))).toBe(true);
      expect(utf8Text(bytes)).toBe(text);
    }
  });

  it('reads and writes many megabytes', () => {
    const photos = 'QUJD'.repeat(2_000_000); // 8 MB of base64, as eight photos would be
    const bytes = utf8Bytes(photos);
    expect(bytes).toHaveLength(photos.length);
    expect(utf8Text(bytes) === photos).toBe(true);
    const coded = toBase64(bytes);
    expect(coded === Buffer.from(photos).toString('base64')).toBe(true);
    expect(Buffer.from(fromBase64(coded)).equals(Buffer.from(bytes))).toBe(true);
  });

  it('keeps an emoji whole where one piece ends and the next begins', () => {
    for (let lead = 8180; lead < 8200; lead++) {
      const text = 'x'.repeat(lead) + '🙏'.repeat(3);
      expect(utf8Text(utf8Bytes(text)) === text).toBe(true);
    }
  });

  it('refuses text that is not base64, and bytes that are not text', () => {
    for (const bad of ['QUJ', 'QU=D', 'QUJ*', '====', 'Q===', 'QUJDé===']) expect(() => fromBase64(bad)).toThrow(BackupError);
    for (const bad of [[0xff], [0xe0, 0xa4], [0xf0, 0x9f, 0x99], [0x80]]) expect(() => utf8Text(Uint8Array.from(bad))).toThrow(BackupError);
  });
});
