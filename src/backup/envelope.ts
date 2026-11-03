// The backup file's lock. The family's data is sealed with AES-256-GCM under a key made from the
// person's password with PBKDF2-SHA256, using the audited pure-JS noble libraries (no native code).
// GCM also checks the file: a wrong password, or any change to the file, fails to open rather than
// giving back damaged data. Pure functions: the random bytes are passed in.

import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';

export const BACKUP_FORMAT = 'sukoon-backup';
export const BACKUP_VERSION = 1;
/** PBKDF2 rounds: slow enough to make guessing a password costly, a few seconds on a phone. */
export const BACKUP_ITERATIONS = 210_000;
const SALT_BYTES = 16;
const NONCE_BYTES = 12;
const KEY_BYTES = 32;

/** Why a backup would not open: the password, a damaged or foreign file, or a newer Sukoon's file. */
export type BackupProblem = 'password' | 'damaged' | 'newer';

export class BackupError extends Error {
  constructor(readonly reason: BackupProblem) {
    super(`The backup could not be opened (${reason}).`);
    this.name = 'BackupError';
  }
}

type Envelope = {
  format: typeof BACKUP_FORMAT;
  version: number;
  kdf: 'pbkdf2-sha256';
  iterations: number;
  salt: string;
  nonce: string;
  data: string;
};

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Standard base64, written out here so it does not depend on what the JavaScript engine offers. */
export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64[n & 63] : '=';
  }
  return out;
}

export function fromBase64(text: string): Uint8Array {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(text) || text.length % 4 !== 0) throw new BackupError('damaged');
  const clean = text.replace(/=+$/, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let value = 0;
  let index = 0;
  for (const char of clean) {
    value = (value << 6) | B64.indexOf(char);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[index++] = (value >> bits) & 255;
    }
  }
  return out;
}

async function keyFrom(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  return pbkdf2Async(sha256, new TextEncoder().encode(password), salt, { c: iterations, dkLen: KEY_BYTES });
}

export type SealOptions = {
  /** `n` random bytes; the app passes the phone's secure random source. */
  random: (n: number) => Uint8Array;
  /** Only tests lower this. */
  iterations?: number;
};

/** The backup file's text: `json` sealed under `password`. */
export async function sealBackup(json: string, password: string, options: SealOptions): Promise<string> {
  const iterations = options.iterations ?? BACKUP_ITERATIONS;
  const salt = options.random(SALT_BYTES);
  const nonce = options.random(NONCE_BYTES);
  const key = await keyFrom(password, salt, iterations);
  const data = gcm(key, nonce).encrypt(new TextEncoder().encode(json));
  const envelope: Envelope = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    kdf: 'pbkdf2-sha256',
    iterations,
    salt: toBase64(salt),
    nonce: toBase64(nonce),
    data: toBase64(data),
  };
  return JSON.stringify(envelope);
}

/** What was sealed in a backup file. Throws BackupError with the reason it would not open. */
export async function openBackup(text: string, password: string): Promise<string> {
  let envelope: Partial<Envelope>;
  try {
    envelope = JSON.parse(text) as Partial<Envelope>;
  } catch {
    throw new BackupError('damaged');
  }
  if (typeof envelope !== 'object' || envelope === null || envelope.format !== BACKUP_FORMAT) {
    throw new BackupError('damaged');
  }
  if (typeof envelope.version !== 'number' || envelope.version > BACKUP_VERSION) throw new BackupError('newer');
  const { iterations, salt, nonce, data } = envelope;
  if (
    envelope.kdf !== 'pbkdf2-sha256' ||
    typeof iterations !== 'number' ||
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > 10_000_000 ||
    typeof salt !== 'string' ||
    typeof nonce !== 'string' ||
    typeof data !== 'string'
  ) {
    throw new BackupError('damaged');
  }
  const key = await keyFrom(password, fromBase64(salt), iterations);
  let plain: Uint8Array;
  try {
    plain = gcm(key, fromBase64(nonce)).decrypt(fromBase64(data));
  } catch {
    // GCM cannot tell a wrong password from a changed file; the password is by far the likelier.
    throw new BackupError('password');
  }
  return new TextDecoder().decode(plain);
}
