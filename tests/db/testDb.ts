// Test adapter: the app's `Db` interface on top of Node's built-in SQLite, in memory.
// It behaves like the expo-sqlite adapter in src/db/open.ts, minus the encryption:
// one connection, and `tx` is BEGIN / COMMIT with ROLLBACK when the callback throws.

import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import type { OpenDb } from '../../src/db/Db';

export function createTestDb(): OpenDb {
  const sqlite = new DatabaseSync(':memory:');
  const bind = (args: unknown[]) => args as SQLInputValue[];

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
    async tx(fn) {
      sqlite.exec('BEGIN');
      try {
        await fn();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    async close() {
      sqlite.close();
    },
  };
}
