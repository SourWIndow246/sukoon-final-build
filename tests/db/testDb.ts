// Test adapter: the app's `Db` interface on top of Node's built-in SQLite, in memory.
// It behaves like the expo-sqlite adapter in src/db/open.ts, minus the encryption:
// one connection, and `tx` is BEGIN / COMMIT with ROLLBACK when the callback throws.

import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import type { OpenDb } from '../../src/db/Db';

export function createTestDb(): OpenDb {
  const sqlite = new DatabaseSync(':memory:');
  const bind = (args: unknown[]) => args as SQLInputValue[];
  // Transactions take turns, as in src/db/open.ts.
  let lastTx: Promise<unknown> = Promise.resolve();

  return {
    async run(sql, args = []) {
      sqlite.prepare(sql).run(...bind(args));
    },
    async all<T>(sql: string, args: unknown[] = []) {
      // Node hands back rows with no prototype; expo-sqlite gives plain objects.
      return sqlite
        .prepare(sql)
        .all(...bind(args))
        .map((row) => ({ ...row })) as T[];
    },
    async first<T>(sql: string, args: unknown[] = []) {
      const row = sqlite.prepare(sql).get(...bind(args));
      return row === undefined ? null : ({ ...row } as T);
    },
    tx(fn) {
      // Same shape as expo-sqlite's withTransactionAsync: BEGIN is inside the try.
      const run = async () => {
        try {
          sqlite.exec('BEGIN');
          await fn();
          sqlite.exec('COMMIT');
        } catch (error) {
          try {
            sqlite.exec('ROLLBACK');
          } catch {
            // already rolled back
          }
          throw error;
        }
      };
      const result = lastTx.then(run);
      lastTx = result.catch(() => undefined); // a failed transaction must not block the next
      return result;
    },
    async close() {
      sqlite.close();
    },
  };
}
