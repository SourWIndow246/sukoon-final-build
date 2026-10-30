/** @jest-environment node */
// SQLCipher itself only exists in the Android build, so this cannot check the encryption.
// It checks what openDb is responsible for: the file name, making and reusing the key,
// keying the connection before anything else, migrating, and the Db adapter. expo-sqlite
// is replaced by a stand-in over Node's SQLite that records every statement it is given.

import { getMember, removeMember, saveMember } from '../../src/db/members';
import { openDb, takeFreshStart } from '../../src/db/open';
import { member } from './fixtures';

type FakeConnection = {
  fileName: string;
  /** Every statement, in order, with a tag for how it arrived. */
  statements: string[];
  closed: boolean;
};

const mockStore = new Map<string, string>();
const mockConnections: FakeConnection[] = [];
let mockStoredNewerSchema = false;
/** Database files on the pretend phone, by name. Opening a name makes the file. */
const mockFiles = new Set<string>();
/** Files whose contents cannot be read with the key given (from another install, say). */
const mockUnreadable = new Set<string>();
/** Every rename asked for, as [from, to]. */
const mockRenames: Array<[string, string]> = [];

jest.mock('expo-file-system', () => ({
  File: class {
    private name: string;
    constructor(directory: string, name: string) {
      if (directory !== 'file:///data/SQLite') throw new Error('not the database directory');
      this.name = name;
    }
    get exists() {
      return mockFiles.has(this.name);
    }
    rename(newName: string) {
      if (!mockFiles.delete(this.name)) throw new Error('no such file');
      mockFiles.add(newName);
      mockUnreadable.delete(this.name);
      mockRenames.push([this.name, newName]);
    }
  },
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (name: string) => mockStore.get(name) ?? null),
  setItemAsync: jest.fn(async (name: string, value: string) => {
    mockStore.set(name, value);
  }),
}));

jest.mock('expo-crypto', () => ({
  getRandomBytes: (count: number) => jest.requireActual('node:crypto').randomBytes(count),
}));

jest.mock('expo-sqlite', () => ({
  defaultDatabaseDirectory: 'file:///data/SQLite',
  openDatabaseAsync: jest.fn(async (fileName: string) => {
    mockFiles.add(fileName);
    const { DatabaseSync } = jest.requireActual('node:sqlite');
    const sqlite = new DatabaseSync(':memory:');
    const connection: FakeConnection = { fileName, statements: [], closed: false };
    mockConnections.push(connection);
    const note = (sql: string) => connection.statements.push(sql);
    const rows = (sql: string, params: unknown[]) => {
      note(sql);
      if (mockUnreadable.has(fileName)) throw new Error('file is not a database');
      if (mockStoredNewerSchema && sql.startsWith('PRAGMA user_version')) return [{ user_version: 99 }];
      return sqlite.prepare(sql).all(...params).map((row: object) => ({ ...row }));
    };
    return {
      // Plain SQLite has no `key` pragma, so it is recorded but not run.
      execAsync: async (sql: string) => {
        note(sql);
      },
      runAsync: async (sql: string, params: unknown[]) => {
        note(sql);
        sqlite.prepare(sql).run(...params);
      },
      getAllAsync: async (sql: string, params: unknown[]) => rows(sql, params),
      getFirstAsync: async (sql: string, params: unknown[]) => rows(sql, params)[0] ?? null,
      // Same shape as expo-sqlite's: BEGIN is inside the try, so a BEGIN that fails because
      // another transaction is open rolls that transaction back.
      withTransactionAsync: async (task: () => Promise<void>) => {
        try {
          sqlite.exec('BEGIN');
          await task();
          sqlite.exec('COMMIT');
        } catch (error) {
          try {
            sqlite.exec('ROLLBACK');
          } catch {
            // already rolled back
          }
          throw error;
        }
      },
      closeAsync: async () => {
        connection.closed = true;
        sqlite.close();
      },
    };
  }),
}));

const USER = '3f2b8c1e-7d4a-4b9e-9a51-0c6d2e8f1a77';
const keyName = (userId: string) => `db-key-${userId}`;

beforeEach(() => {
  mockStore.clear();
  mockConnections.length = 0;
  mockStoredNewerSchema = false;
  mockFiles.clear();
  mockUnreadable.clear();
  mockRenames.length = 0;
  while (takeFreshStart(USER)) {
    // forget a notice an earlier test left behind
  }
});

describe('openDb', () => {
  it('opens sukoon-<userId>.db, keys it first, and brings the schema up to date', async () => {
    const db = await openDb(USER);

    const [connection] = mockConnections;
    expect(connection.fileName).toBe(`sukoon-${USER}.db`);
    const key = mockStore.get(keyName(USER));
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(connection.statements[0]).toBe(`PRAGMA key = "x'${key}'"`);
    expect(connection.statements.filter((s) => s.startsWith('PRAGMA key'))).toHaveLength(1);
    expect(await db.first<{ user_version: number }>('PRAGMA user_version')).toEqual({ user_version: 1 });
    await db.close();
  });

  it('makes the key once and reuses it on the next open', async () => {
    await (await openDb(USER)).close();
    const firstKey = mockStore.get(keyName(USER));

    await (await openDb(USER)).close();

    expect(mockStore.get(keyName(USER))).toBe(firstKey);
    expect(mockConnections[1].statements[0]).toBe(`PRAGMA key = "x'${firstKey}'"`);
  });

  it('gives each account its own file and its own key', async () => {
    const other = '9a1d5e30-2b6c-4f87-8d14-7e0c3b5a6f92';
    await (await openDb(USER)).close();
    await (await openDb(other)).close();

    expect(mockConnections.map((c) => c.fileName)).toEqual([`sukoon-${USER}.db`, `sukoon-${other}.db`]);
    expect(mockStore.get(keyName(USER))).not.toBe(mockStore.get(keyName(other)));
  });

  it('opens one at a time, so two opens for a new account cannot make two keys', async () => {
    const [a, b] = await Promise.all([openDb(USER), openDb(USER)]);

    expect(mockConnections.map((c) => c.statements[0])).toEqual([
      `PRAGMA key = "x'${mockStore.get(keyName(USER))}'"`,
      `PRAGMA key = "x'${mockStore.get(keyName(USER))}'"`,
    ]);
    await a.close();
    await b.close();
  });

  it('refuses a user id that is not safe to put in a file name', async () => {
    await expect(openDb('../../etc/passwd')).rejects.toThrow(/invalid user id/);
    await expect(openDb('')).rejects.toThrow(/invalid user id/);

    expect(mockConnections).toHaveLength(0);
    expect(mockStore.size).toBe(0);
  });

  it('refuses a saved key that is not 64 hex digits, instead of putting it in a statement', async () => {
    mockStore.set(keyName(USER), `abc"; DROP TABLE members;--`);

    await expect(openDb(USER)).rejects.toThrow(/key is damaged/);

    expect(mockConnections).toHaveLength(0);
  });

  it('closes the connection when the schema cannot be brought up to date', async () => {
    mockStoredNewerSchema = true;

    await expect(openDb(USER)).rejects.toThrow(/newer version/);

    expect(mockConnections).toHaveLength(1);
    expect(mockConnections[0].closed).toBe(true);
  });

  it('still opens after a failed open', async () => {
    mockStoredNewerSchema = true;
    await expect(openDb(USER)).rejects.toThrow();
    mockStoredNewerSchema = false;

    const db = await openDb(USER);

    expect(await db.first('PRAGMA user_version')).toEqual({ user_version: 1 });
    await db.close();
  });
});

describe('the Db it returns', () => {
  it('runs the repositories: save, read back, and undo a failed transaction', async () => {
    const db = await openDb(USER);

    await saveMember(db, member({ id: 'papa', conditions: ['asthma'], parentIds: ['gran'], heightCm: 170 }));
    expect(await getMember(db, 'papa')).toEqual(
      member({ id: 'papa', conditions: ['asthma'], parentIds: ['gran'], heightCm: 170 }),
    );
    expect(await db.first('SELECT * FROM members WHERE id = ?', ['nobody'])).toBeNull();

    await expect(
      db.tx(async () => {
        await db.run('DELETE FROM members');
        throw new Error('stop');
      }),
    ).rejects.toThrow('stop');
    expect(await db.all('SELECT id FROM members')).toHaveLength(1);
    await db.close();
  });

  it('queues transactions started together instead of letting them undo each other', async () => {
    const db = await openDb(USER);
    await saveMember(db, member({ id: 'dad' }));
    await saveMember(db, member({ id: 'kid', parentIds: ['dad'] }));

    await Promise.all([
      removeMember(db, 'dad'),
      saveMember(db, member({ id: 'cousin', parentIds: ['aunt'] })),
      saveMember(db, member({ id: 'niece', parentIds: ['aunt', 'cousin'] })),
    ]);

    expect(await getMember(db, 'dad')).toBeNull();
    expect((await getMember(db, 'kid'))?.parentIds).toEqual([]);
    expect((await getMember(db, 'cousin'))?.parentIds).toEqual(['aunt']);
    expect((await getMember(db, 'niece'))?.parentIds).toEqual(['aunt', 'cousin']);
    await db.close();
  });

  it('a failed transaction only undoes itself and does not block the next one', async () => {
    const db = await openDb(USER);

    const failing = db.tx(async () => {
      await db.run("INSERT INTO settings (key, value) VALUES ('plus', 'true')");
      await Promise.resolve();
      throw new Error('boom');
    });
    const saving = saveMember(db, member({ id: 'kid', parentIds: ['mum'] }));
    await expect(failing).rejects.toThrow('boom');
    await saving;
    await saveMember(db, member({ id: 'later' })); // the queue still runs after the failure

    expect((await getMember(db, 'kid'))?.parentIds).toEqual(['mum']);
    expect(await getMember(db, 'later')).not.toBeNull();
    expect(await db.all('SELECT key FROM settings')).toEqual([]);
    await db.close();
  });

  it('closes the connection', async () => {
    const db = await openDb(USER);

    await db.close();

    expect(mockConnections[0].closed).toBe(true);
  });
});

// Final review I5: Android can restore the database file from a backup without its key (SecureStore
// keys are never backed up). A key made just now cannot read a file that was already there, so that
// file is set aside (kept, not deleted) and a fresh database is started, and the app says so once.
describe('an old database this phone cannot read', () => {
  const NAME = `sukoon-${USER}.db`;
  const NOW = 1_767_225_600_000;

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('is set aside, with its journal files, and a fresh database is opened when the key was just made', async () => {
    mockFiles.add(NAME);
    mockFiles.add(`${NAME}-wal`);
    mockUnreadable.add(NAME);

    const db = await openDb(USER);

    expect(mockRenames).toEqual([
      [NAME, `${NAME}.unreadable-${NOW}`],
      [`${NAME}-wal`, `${NAME}-wal.unreadable-${NOW}`],
    ]);
    expect(mockConnections).toHaveLength(2);
    expect(mockConnections[0].closed).toBe(true);
    expect(mockConnections[1].fileName).toBe(NAME);
    expect(mockConnections[1].statements[0]).toBe(`PRAGMA key = "x'${mockStore.get(keyName(USER))}'"`);
    expect(await db.first('PRAGMA user_version')).toEqual({ user_version: 1 });
    await db.close();
  });

  it('leaves a one-time notice that Sukoon started fresh', async () => {
    mockFiles.add(NAME);
    mockUnreadable.add(NAME);
    await (await openDb(USER)).close();

    expect(takeFreshStart(USER)).toBe(true);
    expect(takeFreshStart(USER)).toBe(false);
  });

  it('is left alone when the key was already saved: that failure is shown, not hidden', async () => {
    mockStore.set(keyName(USER), 'a'.repeat(64));
    mockFiles.add(NAME);
    mockUnreadable.add(NAME);

    await expect(openDb(USER)).rejects.toThrow('file is not a database');

    expect(mockRenames).toEqual([]);
    expect(mockFiles.has(NAME)).toBe(true);
    expect(takeFreshStart(USER)).toBe(false);
  });

  it('is not involved when there was no file: a new account just opens, with no notice', async () => {
    await (await openDb(USER)).close();

    expect(mockRenames).toEqual([]);
    expect(takeFreshStart(USER)).toBe(false);
  });

  it('does not hide a failure of a brand-new database', async () => {
    mockStoredNewerSchema = true;

    await expect(openDb(USER)).rejects.toThrow(/newer version/);

    expect(mockRenames).toEqual([]);
    expect(takeFreshStart(USER)).toBe(false);
  });
});
