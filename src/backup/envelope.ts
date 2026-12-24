// The backup file's lock. The family's data is sealed with AES-256-GCM under a key made from the
// person's password with PBKDF2-SHA256: natively when the app has its small Kotlin module, else with
// the audited pure-JS noble libraries.
// GCM also checks the file: a wrong password, or any change to the file, fails to open rather than
// giving back damaged data. Pure functions: the random bytes are passed in.

import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';

import { nativeKdf } from './nativeKdf';

export const BACKUP_FORMAT = 'sukoon-backup';
/** The file every Sukoon can open. */
export const BACKUP_VERSION = 1;
/**
 * The same file with more rounds than the first Sukoons accept. They answer a higher version with "from
 * a newer Sukoon, update the app", where the rounds alone would have looked like damage.
 */
export const STRONG_VERSION = 2;
/** PBKDF2 rounds in JavaScript: slow enough to make guessing a password costly, and as slow as a phone can bear. */
export const BACKUP_ITERATIONS = 210_000;
/** The rounds when the phone's own code does them, which is many times faster. */
export const STRONG_ITERATIONS = 600_000;
/** More than Sukoon itself would ever use only makes a file slow to try: it is not one of ours. */
const MAX_ITERATIONS = 2 * STRONG_ITERATIONS;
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

// A backup carries every prescription photo, so its text runs to tens of megabytes. Everything below
// works out the size first and writes straight into bytes of that size, or builds text a piece at a
// time: a list of numbers, or adding one letter at a time, would take many times the memory.

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_CODES = Uint8Array.from(B64, (char) => char.charCodeAt(0));
const PAD = '='.charCodeAt(0);
const NOT_B64 = 255;
const B64_VALUES = new Uint8Array(128).fill(NOT_B64);
B64_CODES.forEach((code, value) => {
  B64_VALUES[code] = value;
});

/** How many characters are turned into text at once: more would be too many arguments for one call. */
const PIECE = 4096;

const textOf = (codes: Uint8Array | Uint16Array, length: number) =>
  String.fromCharCode.apply(null, codes.subarray(0, length) as unknown as number[]);

/** Standard base64, written out here so it does not depend on what the JavaScript engine offers. */
export function toBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  const codes = new Uint8Array(PIECE);
  let filled = 0;
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    codes[filled++] = B64_CODES[(n >> 18) & 63];
    codes[filled++] = B64_CODES[(n >> 12) & 63];
    codes[filled++] = i + 1 < bytes.length ? B64_CODES[(n >> 6) & 63] : PAD;
    codes[filled++] = i + 2 < bytes.length ? B64_CODES[n & 63] : PAD;
    if (filled === PIECE) {
      parts.push(textOf(codes, filled));
      filled = 0;
    }
  }
  parts.push(textOf(codes, filled));
  return parts.join('');
}

export function fromBase64(text: string): Uint8Array {
  if (text.length % 4 !== 0) throw new BackupError('damaged');
  let length = text.length;
  for (let pad = 0; pad < 2 && text.charCodeAt(length - 1) === PAD; pad++) length--;
  const out = new Uint8Array(Math.floor((length * 3) / 4));
  let bits = 0;
  let value = 0;
  let index = 0;
  for (let i = 0; i < length; i++) {
    const code = text.charCodeAt(i);
    const six = code < 128 ? B64_VALUES[code] : NOT_B64;
    if (six === NOT_B64) throw new BackupError('damaged');
    value = ((value << 6) | six) & 0xffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[index++] = (value >> bits) & 255;
    }
  }
  return out;
}

/** How many UTF-8 bytes a character takes. */
const sizeOf = (code: number) => (code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4);

/**
 * UTF-8 by hand, as base64 is: the phone's JavaScript engine is not certain to have TextEncoder and
 * TextDecoder, and a backup that would not open on the phone would be worse than none.
 */
export function utf8Bytes(text: string): Uint8Array {
  let length = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.codePointAt(i) as number;
    if (code > 0xffff) i++; // it took two places in the text
    length += sizeOf(code);
  }
  const out = new Uint8Array(length);
  let at = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.codePointAt(i) as number;
    if (code > 0xffff) i++;
    const size = sizeOf(code);
    if (size === 1) {
      out[at++] = code;
      continue;
    }
    // The first byte says how many follow; each of those holds six bits, the highest first.
    out[at++] = (size === 2 ? 0xc0 : size === 3 ? 0xe0 : 0xf0) | (code >> (6 * (size - 1)));
    for (let left = size - 2; left >= 0; left--) out[at++] = 0x80 | ((code >> (6 * left)) & 63);
  }
  return out;
}

export function utf8Text(bytes: Uint8Array): string {
  const parts: string[] = [];
  const units = new Uint16Array(PIECE);
  let filled = 0;
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i];
    let code: number;
    let size: number;
    if (b < 0x80) {
      code = b;
      size = 1;
    } else if (b >> 5 === 6) {
      code = ((b & 31) << 6) | (bytes[i + 1] & 63);
      size = 2;
    } else if (b >> 4 === 14) {
      code = ((b & 15) << 12) | ((bytes[i + 1] & 63) << 6) | (bytes[i + 2] & 63);
      size = 3;
    } else if (b >> 3 === 30) {
      code = ((b & 7) << 18) | ((bytes[i + 1] & 63) << 12) | ((bytes[i + 2] & 63) << 6) | (bytes[i + 3] & 63);
      size = 4;
    } else throw new BackupError('damaged');
    if (i + size > bytes.length || code > 0x10ffff) throw new BackupError('damaged');
    if (code < 0x10000) units[filled++] = code;
    else {
      units[filled++] = 0xd800 + ((code - 0x10000) >> 10);
      units[filled++] = 0xdc00 + ((code - 0x10000) & 0x3ff);
    }
    // One place is kept free, for a character that takes two.
    if (filled >= PIECE - 1) {
      parts.push(textOf(units, filled));
      filled = 0;
    }
    i += size;
  }
  parts.push(textOf(units, filled));
  return parts.join('');
}

/** The key made by the phone's own code (see nativeKdf.ts), or null when it is not there or it failed. */
async function nativeKey(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array | null> {
  try {
    const made = await nativeKdf()?.pbkdf2Sha256(toBase64(utf8Bytes(password)), toBase64(salt), iterations, KEY_BYTES);
    const key = made === undefined ? null : fromBase64(made);
    return key?.length === KEY_BYTES ? key : null;
  } catch {
    return null;
  }
}

/** The same key made in JavaScript: slower, and always there. */
const scriptKey = (password: string, salt: Uint8Array, iterations: number) =>
  pbkdf2Async(sha256, utf8Bytes(password), salt, { c: iterations, dkLen: KEY_BYTES });

/**
 * One spelling for text that looks the same. Some keyboards write ड़ as one character and some as two, and
 * a backup is usually opened on another phone than the one that made it.
 */
const oneSpelling = (password: string) => password.normalize('NFC');

export type SealOptions = {
  /** `n` random bytes; the app passes the phone's secure random source. */
  random: (n: number) => Uint8Array;
  /** Only tests lower this. */
  iterations?: number;
};

/** The backup file's text: `json` sealed under `password`. */
export async function sealBackup(json: string, password: string, options: SealOptions): Promise<string> {
  const salt = options.random(SALT_BYTES);
  const nonce = options.random(NONCE_BYTES);
  let iterations = options.iterations ?? STRONG_ITERATIONS;
  const secret = oneSpelling(password);
  let key = await nativeKey(secret, salt, iterations);
  if (key === null) {
    iterations = options.iterations ?? BACKUP_ITERATIONS;
    key = await scriptKey(secret, salt, iterations);
  }
  const data = gcm(key, nonce).encrypt(utf8Bytes(json));
  const envelope: Envelope = {
    format: BACKUP_FORMAT,
    version: iterations > BACKUP_ITERATIONS ? STRONG_VERSION : BACKUP_VERSION,
    kdf: 'pbkdf2-sha256',
    iterations,
    salt: toBase64(salt),
    nonce: toBase64(nonce),
    data: toBase64(data),
  };
  return JSON.stringify(envelope);
}

/** A backup file's outside, checked without its password. Throws BackupError when it is not one Sukoon can open. */
export function readEnvelope(text: string): Envelope {
  let envelope: Partial<Envelope>;
  try {
    envelope = JSON.parse(text) as Partial<Envelope>;
  } catch {
    throw new BackupError('damaged');
  }
  if (typeof envelope !== 'object' || envelope === null || envelope.format !== BACKUP_FORMAT) {
    throw new BackupError('damaged');
  }
  if (typeof envelope.version !== 'number' || envelope.version > STRONG_VERSION) throw new BackupError('newer');
  const { iterations, salt, nonce, data } = envelope;
  if (
    envelope.kdf !== 'pbkdf2-sha256' ||
    typeof iterations !== 'number' ||
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > MAX_ITERATIONS ||
    typeof salt !== 'string' ||
    typeof nonce !== 'string' ||
    typeof data !== 'string'
  ) {
    throw new BackupError('damaged');
  }
  return envelope as Envelope;
}

/** What was sealed in a backup file. Throws BackupError with the reason it would not open. */
export async function openBackup(text: string, password: string): Promise<string> {
  const { iterations, salt: saltText, nonce, data } = readEnvelope(text);
  const salt = fromBase64(saltText);
  const nonceBytes = fromBase64(nonce);
  const sealed = fromBase64(data);
  // Older Sukoons locked the file with the password exactly as it was typed.
  for (const secret of new Set([oneSpelling(password), password])) {
    const key = (await nativeKey(secret, salt, iterations)) ?? (await scriptKey(secret, salt, iterations));
    let plain: Uint8Array;
    try {
      plain = gcm(key, nonceBytes).decrypt(sealed);
    } catch {
      continue;
    }
    return utf8Text(plain);
  }
  // GCM cannot tell a wrong password from a changed file; the password is by far the likelier.
  throw new BackupError('password');
}
