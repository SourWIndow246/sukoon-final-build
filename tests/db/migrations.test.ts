/** @jest-environment node */
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { getMember, listMembers, saveMember } from '../../src/db/members';
import { getCheckin, messagesFor } from '../../src/db/checkins';
import { listPrescriptions } from '../../src/db/prescriptions';
import { dayOf } from '../../src/domain/age';
import { member } from './fixtures';
import { OLD_VERSIONS, oldDb, seedOldFamily } from './oldSchemas';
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

const TABLES = ['checkins', 'member_parents', 'member_partners', 'members', 'messages', 'prescription_photos', 'prescriptions', 'settings'];

/** Every table's columns and every index, so two databases can be compared. */
const shape = async (target: OpenDb) => {
  const columns: Record<string, unknown> = {};
  for (const table of TABLES) {
    columns[table] = await target.all(`SELECT name, type, "notnull", dflt_value, pk FROM pragma_table_info('${table}') ORDER BY name`);
  }
  const indexes = await target.all("SELECT name, tbl_name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%' ORDER BY name");
  return { columns, indexes };
};

describe('migrate', () => {
  it('creates every table and records the schema version', async () => {
    expect(await userVersion()).toBe(0);

    await migrate(db);

    expect(await tableNames()).toEqual(TABLES);
    expect(await userVersion()).toBe(6);
  });

  it('is harmless to run twice, and keeps the data already saved', async () => {
    await migrate(db);
    await saveMember(db, member({ id: 'papa', name: 'Papa', conditions: ['asthma'] }));

    await migrate(db);

    expect(await userVersion()).toBe(6);
    expect((await getMember(db, 'papa'))?.conditions).toEqual(['asthma']);
  });

  it('refuses a database written by a newer version of the app', async () => {
    await db.run('PRAGMA user_version = 99');

    await expect(migrate(db)).rejects.toThrow(/newer/i);
    expect(await tableNames()).toEqual([]);
  });
});

// The path every tester's phone takes: a database made by an earlier release, with a family, a
// conversation and a prescription in it.
describe.each(OLD_VERSIONS)('a phone still on version %i', (version) => {
  beforeEach(async () => {
    await db.close();
    db = await oldDb(version);
    await seedOldFamily(db, version);
  });

  it('comes up to version 6 with every row as it was', async () => {
    await migrate(db);

    expect(await userVersion()).toBe(6);
    expect((await listMembers(db)).map((m) => m.id)).toEqual(['dadaji', 'papa', 'aarav']);
    expect(await getMember(db, 'dadaji')).toMatchObject({ name: 'Dadaji', age: 78, face: 8, conditions: ['Diabetes'], familyFlags: ['thyroid'] });
    expect(await getCheckin(db, 'c1')).toMatchObject({ memberId: 'papa', complaint: 'acidity', light: 'green', practice: true, weather: null });
    expect((await messagesFor(db, 'c1')).map((m) => [m.role, m.text, m.options])).toEqual([
      ['assistant', 'Aaiye baat karein.', ['Haan']],
      ['user', 'acidity', []],
    ]);
    expect(await db.first('SELECT value FROM settings WHERE key = ?', ['language'])).toEqual({ value: 'English' });
    expect((await listPrescriptions(db, 'dadaji')).map((p) => p.doctor)).toEqual(version >= 3 ? ['Dr. Rao'] : []);
    if (version >= 4) expect((await getCheckin(db, 'c1'))?.doctorFeedback).toMatchObject({ verdict: 'agreed', note: 'BP check' });
    if (version >= 5) expect(await db.all('SELECT * FROM prescription_photos')).toEqual([{ name: 'rx-1.jpg', data: 'UEhPVE8=' }]);
  });

  it('counts everyone as living, every parent as a parent by birth, and nobody as a couple', async () => {
    await migrate(db);

    expect(await getMember(db, 'papa')).toMatchObject({ parentIds: ['dadaji'], parentKinds: { dadaji: 'birth' }, partnerIds: [], passedAway: false, bornOn: null });
  });

  // The age may have been corrected long after the person was added, so counting from created_at
  // (2025 here) would add years twice, and could end a baby's extra care too early.
  it('counts ages from the day of the update, not from the day they were added', async () => {
    await migrate(db);

    const now = new Date();
    expect(await getMember(db, 'papa', now)).toMatchObject({ age: 59, ageNotedOn: dayOf(now) });
    expect((await getMember(db, 'aarav', now))?.age).toBe(0);
    const nextYear = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate() + 1);
    expect((await getMember(db, 'papa', nextYear))?.age).toBe(60);
  });

  it('ends up exactly like a new phone', async () => {
    await migrate(db);
    const fresh = createTestDb();
    await migrate(fresh);

    expect(await shape(db)).toEqual(await shape(fresh));
    await fresh.close();
  });

  it('stays on its version, untouched, when the update cannot finish', async () => {
    const before = await db.all('SELECT * FROM members');
    const full = { ...db, run: (sql: string, args?: unknown[]) => (/member_partners/.test(sql) ? Promise.reject(new Error('disk full')) : db.run(sql, args)) };

    await expect(migrate(full)).rejects.toThrow('disk full');

    expect(await userVersion()).toBe(5);
    expect(await db.all('SELECT * FROM members')).toEqual(before);
    await migrate(db); // and the next launch simply tries again
    expect(await userVersion()).toBe(6);
  });
});
