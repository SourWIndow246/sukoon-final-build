// Opens the encrypted on-phone database for one signed-in account. This is the only file
// that touches expo-sqlite, SecureStore and the encryption key; everything else sees `Db`.

import { getRandomBytes } from 'expo-crypto';
import { getItemAsync, setItemAsync } from 'expo-secure-store';
import { openDatabaseAsync, type SQLiteBindValue, type SQLiteDatabase } from 'expo-sqlite';

import type { OpenDb } from './Db';
import { migrate } from './migrations';

/** A 256-bit key written as 64 hex digits. */
const KEY_PATTERN = /^[0-9a-f]{64}$/;

/** The account's key from SecureStore, made and saved first if this account has none yet. */
async function keyFor(userId: string): Promise<string> {
  const name = `db-key-${userId}`;
  const saved = await getItemAsync(name);
  if (saved !== null) return saved;

  const key = Array.from(getRandomBytes(32), (byte) => byte.toString(16).padStart(2, '0')).join('');
  await setItemAsync(name, key);
  return key;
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

  const key = await keyFor(userId);
  // The key goes into a statement, which cannot take a bound value, so check its shape first.
  if (!KEY_PATTERN.test(key)) throw new Error('Cannot open the database: the saved key is damaged.');

  const sqlite = await openDatabaseAsync(`sukoon-${userId}.db`);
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
