/** @jest-environment node */
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { getMember, saveMember } from '../../src/db/members';
import { getCheckin, messagesFor } from '../../src/db/checkins';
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

    expect(await tableNames()).toEqual(['checkins', 'member_parents', 'members', 'messages', 'prescription_photos', 'prescriptions', 'settings']);
    expect(await userVersion()).toBe(5);
  });

  it('is harmless to run twice, and keeps the data already saved', async () => {
    await migrate(db);
    await saveMember(db, member({ id: 'papa', name: 'Papa', conditions: ['asthma'] }));

    await migrate(db);

    expect(await userVersion()).toBe(5);
    expect((await getMember(db, 'papa'))?.conditions).toEqual(['asthma']);
  });

  // The path every tester's phone takes: a database made by the first release (schema 1, written
  // here as that release made it), with a family member and a conversation in it.
  it('brings a populated version 1 database up to 5 with every row intact', async () => {
    for (const statement of [
      `CREATE TABLE members (
        id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, age INTEGER NOT NULL, gender TEXT NOT NULL,
        kind TEXT NOT NULL, face INTEGER NOT NULL, relation TEXT NOT NULL, height_cm REAL, weight_kg REAL,
        blood_group TEXT, conditions TEXT NOT NULL DEFAULT '[]', allergies TEXT NOT NULL DEFAULT '[]',
        medicines TEXT NOT NULL DEFAULT '[]', vaccines TEXT NOT NULL DEFAULT '',
        family_flags TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL)`,
      'CREATE TABLE member_parents (child_id TEXT NOT NULL, parent_id TEXT NOT NULL, PRIMARY KEY (child_id, parent_id))',
      `CREATE TABLE checkins (
        id TEXT PRIMARY KEY NOT NULL, member_id TEXT NOT NULL, started_at TEXT NOT NULL, ended_at TEXT,
        complaint TEXT NOT NULL DEFAULT '', light TEXT, triage_suggestion TEXT, practice INTEGER NOT NULL DEFAULT 0)`,
      `CREATE TABLE messages (
        id TEXT PRIMARY KEY NOT NULL, checkin_id TEXT NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL,
        options TEXT NOT NULL DEFAULT '[]', at TEXT NOT NULL)`,
      'CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)',
    ]) {
      await db.run(statement);
    }
    await db.run(
      `INSERT INTO members (id, name, age, gender, kind, face, relation, conditions, created_at)
       VALUES ('papa', 'Papa', 62, 'Male', 'Adult', 2, 'Father', '["asthma"]', '2026-09-01T08:00:00.000Z')`,
    );
    await db.run(
      `INSERT INTO checkins (id, member_id, started_at, ended_at, complaint, light, practice)
       VALUES ('c1', 'papa', '2026-09-02T09:00:00.000Z', '2026-09-02T09:10:00.000Z', 'acidity', 'green', 1)`,
    );
    await db.run(
      `INSERT INTO messages (id, checkin_id, role, text, options, at) VALUES
       ('m1', 'c1', 'assistant', 'Aaiye baat karein.', '[]', '2026-09-02T09:00:00.000Z'),
       ('m2', 'c1', 'user', 'acidity', '[]', '2026-09-02T09:01:00.000Z')`,
    );
    await db.run("INSERT INTO settings (key, value) VALUES ('language', 'English')");
    await db.run('PRAGMA user_version = 1');

    await migrate(db);

    expect(await userVersion()).toBe(5);
    expect((await getMember(db, 'papa'))).toMatchObject({ name: 'Papa', age: 62, conditions: ['asthma'] });
    const checkin = await getCheckin(db, 'c1');
    expect(checkin).toMatchObject({ memberId: 'papa', complaint: 'acidity', light: 'green', practice: true });
    expect(checkin?.weather).toBeNull();
    expect((await messagesFor(db, 'c1')).map((m) => [m.role, m.text])).toEqual([
      ['assistant', 'Aaiye baat karein.'],
      ['user', 'acidity'],
    ]);
    expect(await db.first('SELECT value FROM settings WHERE key = ?', ['language'])).toEqual({ value: 'English' });
    expect(await tableNames()).toContain('prescriptions');
    expect(await db.all('SELECT * FROM prescriptions')).toEqual([]);
  });

  it('refuses a database written by a newer version of the app', async () => {
    await db.run('PRAGMA user_version = 99');

    await expect(migrate(db)).rejects.toThrow(/newer/i);
    expect(await tableNames()).toEqual([]);
  });
});
