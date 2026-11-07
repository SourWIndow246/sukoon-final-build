/** @jest-environment node */
// The backup file's lock: AES-256-GCM with a key made from the person's password (PBKDF2-SHA256).
// What goes in comes out only with the same password, and any change to the file is caught.

import { BackupError, openBackup, sealBackup, BACKUP_ITERATIONS } from '../../src/backup/envelope';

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
    await expect(openBackup(JSON.stringify({ ...envelope, version: 2 }), 'correct horse')).rejects.toMatchObject({
      reason: 'newer',
    });
    await expect(openBackup('not a backup', 'x')).rejects.toMatchObject({ reason: 'damaged' });
    await expect(openBackup('{"format":"something-else"}', 'x')).rejects.toMatchObject({ reason: 'damaged' });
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
