/** @jest-environment node */
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { getMember, saveMember } from '../../src/db/members';
import { member } from './fixtures';
import { createTestDb } from './testDb';

let db: OpenDb;

beforeEach(() => {
  db = createTestDb();
});

afterEach(async () => {
  await db.close();
});

const userVersion = async () =>
  (await db.first<{ user_version: number }>('PRAGMA user_version'))?.user_version;

const tableNames = async () =>
  (
    await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
  ).map((row) => row.name);

describe('migrate', () => {
  it('creates every table and records the schema version', async () => {
    expect(await userVersion()).toBe(0);

    await migrate(db);

    expect(await tableNames()).toEqual(['checkins', 'member_parents', 'members', 'messages', 'prescriptions', 'settings']);
    expect(await userVersion()).toBe(3);
  });

  it('is harmless to run twice, and keeps the data already saved', async () => {
    await migrate(db);
    await saveMember(db, member({ id: 'papa', name: 'Papa', conditions: ['asthma'] }));

    await migrate(db);

    expect(await userVersion()).toBe(3);
    expect((await getMember(db, 'papa'))?.conditions).toEqual(['asthma']);
  });

  it('refuses a database written by a newer version of the app', async () => {
    await db.run('PRAGMA user_version = 99');

    await expect(migrate(db)).rejects.toThrow(/newer/i);
    expect(await tableNames()).toEqual([]);
  });
});
