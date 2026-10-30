// Opens the encrypted on-phone database for one signed-in account. This is the only file
// that touches expo-sqlite, SecureStore and the encryption key; everything else sees `Db`.

import { getRandomBytes } from 'expo-crypto';
import { File } from 'expo-file-system';
import { getItemAsync, setItemAsync } from 'expo-secure-store';
import { defaultDatabaseDirectory, openDatabaseAsync, type SQLiteBindValue, type SQLiteDatabase } from 'expo-sqlite';

import type { OpenDb } from './Db';
import { migrate } from './migrations';

/** A 256-bit key written as 64 hex digits. */
const KEY_PATTERN = /^[0-9a-f]{64}$/;

/**
 * The account's key from SecureStore, made and saved first if this account has none yet. `made`
 * says it was made just now.
 */
async function keyFor(userId: string): Promise<{ key: string; made: boolean }> {
  const name = `db-key-${userId}`;
  const saved = await getItemAsync(name);
  if (saved !== null) return { key: saved, made: false };

  const key = Array.from(getRandomBytes(32), (byte) => byte.toString(16).padStart(2, '0')).join('');
  await setItemAsync(name, key);
  return { key, made: true };
}

/** SQLite keeps these beside a database file; they belong to it and go where it goes. */
const COMPANION_SUFFIXES = ['', '-wal', '-shm', '-journal'];

/** Whether the database file is already on the phone. Unknown counts as no. */
function fileExists(name: string): boolean {
  try {
    return new File(defaultDatabaseDirectory, name).exists;
  } catch {
    return false;
  }
}

/** Rename an unreadable database file, and its companions, to `<name>.unreadable-<time>`. Nothing is deleted. */
function setAside(name: string): void {
  const stamp = Date.now();
  for (const suffix of COMPANION_SUFFIXES) {
    const file = new File(defaultDatabaseDirectory, name + suffix);
    if (file.exists) file.rename(`${name}${suffix}.unreadable-${stamp}`);
  }
}

/** Accounts whose old database was set aside on this run, until the app has said so once. */
const startedFresh = new Set<string>();

/**
 * True once after this account's old database could not be read and was set aside for a fresh one,
 * so the app can say so; false after that, and for everyone else.
 */
export function takeFreshStart(userId: string): boolean {
  return startedFresh.delete(userId);
}

/** Wrap an expo-sqlite connection as our `Db`. */
function adapt(sqlite: SQLiteDatabase): OpenDb {
  const bind = (args: unknown[]) => args as SQLiteBindValue[];
  // Transactions take turns. expo's withTransactionAsync runs BEGIN inside its try, so a
  // second one started while the first is open would fail its BEGIN and then ROLLBACK the
  // first one's work.
  let lastTx: Promise<unknown> = Promise.resolve();
  return {
    async run(sql, args = []) {
      await sqlite.runAsync(sql, bind(args));
    },
    all: <T>(sql: string, args: unknown[] = []) => sqlite.getAllAsync<T>(sql, bind(args)),
    first: <T>(sql: string, args: unknown[] = []) => sqlite.getFirstAsync<T>(sql, bind(args)),
    // Not withExclusiveTransactionAsync: that opens a second connection, and SQLCipher keys
    // a connection one at a time, so the second one could not read the encrypted file.
    tx: (fn) => {
      const result = lastTx.then(() => sqlite.withTransactionAsync(fn));
      lastTx = result.catch(() => undefined); // a failed transaction must not block the next
      return result;
    },
    close: () => sqlite.closeAsync(),
  };
}

async function open(userId: string): Promise<OpenDb> {
  // The id becomes part of a file name and a SecureStore key, so allow only what a
  // Supabase user id (a UUID) is made of.
  if (!/^[A-Za-z0-9-]+$/.test(userId)) throw new Error('Cannot open the database: invalid user id.');

  const { key, made } = await keyFor(userId);
  // The key goes into a statement, which cannot take a bound value, so check its shape first.
  if (!KEY_PATTERN.test(key)) throw new Error('Cannot open the database: the saved key is damaged.');

  const name = `sukoon-${userId}.db`;
  // Looked at before opening, which would make the file. A file that is there although its key was
  // only made now came back without its key (Android restored it from a backup, say).
  const leftOver = made && fileExists(name);
  try {
    return await openKeyed(name, key);
  } catch (error) {
    if (!leftOver) throw error;
    // Nothing can ever read that file, so it is set aside, not deleted, and a fresh one started.
    setAside(name);
    startedFresh.add(userId);
    return openKeyed(name, key);
  }
}

/** Open the file, key the connection, and bring the schema up to date; close it again on failure. */
async function openKeyed(name: string, key: string): Promise<OpenDb> {
  const sqlite = await openDatabaseAsync(name);
  try {
    // Must come before any other statement on the connection.
    await sqlite.execAsync(`PRAGMA key = "x'${key}'"`);
    const db = adapt(sqlite);
    await migrate(db);
    return db;
  } catch (error) {
    await sqlite.closeAsync();
    throw error;
  }
}

// Opens run one at a time. A second open for the same account (a quick sign-out and
// sign-in, or React running an effect twice in development) would otherwise race the
// first one to create the key and the file.
let opening: Promise<unknown> = Promise.resolve();

/** Open (creating it if needed) the encrypted database `sukoon-<userId>.db` and bring it up to date. */
export function openDb(userId: string): Promise<OpenDb> {
  const result = opening.then(() => open(userId));
  opening = result.catch(() => undefined);
  return result;
}
