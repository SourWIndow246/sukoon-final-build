/** @jest-environment node */
// What a backup holds, and putting it back. Real in-memory database, pretend phone storage.

import { addMessage, finishCheckin, listCheckins, messagesFor, setDoctorFeedback, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { getMember, listMembers, saveMember } from '../../src/db/members';
import { migrate } from '../../src/db/migrations';
import { addPrescription, listPrescriptions } from '../../src/db/prescriptions';
import { getSetting, setSetting } from '../../src/db/settings';
import { backupContents, photosLeftOut, restoreSnapshot, takeSnapshot } from '../../src/backup/snapshot';
import { photoUri, sealPhoto, sealedPhoto } from '../../src/prescriptions/photos';
import { dayOf } from '../../src/domain/age';
import { member, suggestion } from '../db/fixtures';
import { OLD_VERSIONS, oldDb, seedOldFamily } from '../db/oldSchemas';
import { createTestDb } from '../db/testDb';
import { contents, files, resetFiles } from '../export/fakeFileSystem';

jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);

const OLD_PHONE = 'old-user';
const NEW_PHONE = 'new-user';
const OLD_PHOTO = `file:///data/document/prescriptions/${OLD_PHONE}/rx-1.jpg`;

let n = 0;
const deps = () => ({ newId: () => `id-${++n}`, now: () => '2026-11-01T10:00:00.000Z' });

let db: OpenDb;

/** A family on the old phone: two people, a finished check-in with words and feedback, a prescription with a photo. */
async function seedFamily(target: OpenDb) {
  await saveMember(target, member({ id: 'dadaji', name: 'Dadaji', conditions: ['Diabetes'] }));
  await saveMember(target, member({ id: 'papa', name: 'Papa', age: 50, ageNotedOn: '2024-01-01', parentIds: ['dadaji', 'dadi'], parentKinds: { dadaji: 'birth', dadi: 'step' } }));
  await saveMember(target, member({ id: 'dadi', name: 'Dadi', age: 80, bornOn: '1940-05', passedAway: true, partnerIds: ['dadaji'] }));
  await setSetting(target, 'selfId', 'papa');
  const id = await startCheckin(target, 'papa', true, deps());
  await addMessage(target, id, { role: 'assistant', text: 'Kya hua?' }, deps());
  await addMessage(target, id, { role: 'user', text: 'Chakkar' }, deps());
  await finishCheckin(target, id, suggestion('yellow'), deps());
  await setDoctorFeedback(target, id, { verdict: 'agreed', note: 'BP check' });
  files.add(OLD_PHOTO);
  contents.set(OLD_PHOTO, 'UEhPVE8=');
  await addPrescription(target, { memberId: 'dadaji', visitDate: '2026-10-01', doctor: 'Dr. Rao', medicines: ['Dolo'], notes: '', photoPath: OLD_PHOTO }, deps());
  await setSetting(target, 'easyReading', 'on');
  await setSetting(target, 'aiRestDay', '2026-11-01');
  await setSetting(target, 'reportFiles', '["file:///cache/Print/x.pdf"]');
}

beforeEach(async () => {
  resetFiles();
  db = createTestDb();
  await migrate(db);
});

afterEach(async () => {
  await db.close();
});

describe('takeSnapshot', () => {
  it('holds every table of the family, the photos, and only the settings that describe the family', async () => {
    await seedFamily(db);
    const snapshot = await takeSnapshot(db, OLD_PHONE);

    expect(snapshot.app).toBe('sukoon');
    expect(snapshot.schema).toBe(6);
    expect(snapshot.tables.members).toHaveLength(3);
    expect(snapshot.tables.member_parents).toHaveLength(2);
    expect(snapshot.tables.member_partners).toEqual([{ a_id: 'dadaji', b_id: 'dadi' }]);
    expect(snapshot.tables.checkins).toHaveLength(1);
    expect(snapshot.tables.messages).toHaveLength(2);
    expect(snapshot.tables.prescriptions).toHaveLength(1);
    expect(snapshot.photos).toEqual({ 'rx-1.jpg': 'UEhPVE8=' });
    const keys = snapshot.tables.settings.map((row) => row.key);
    expect(keys).toContain('easyReading');
    expect(keys).toContain('selfId');
    expect(keys).not.toContain('aiRestDay');
    expect(keys).not.toContain('reportFiles');
  });

  it('can say how many prescription photos it could not read, here and once the file is opened', async () => {
    await seedFamily(db);
    expect(photosLeftOut(await takeSnapshot(db, OLD_PHONE))).toBe(0);

    files.delete(OLD_PHOTO); // the photo is gone from the phone
    const missing = 'file:///data/document/prescriptions/old/rx-2.jpg';
    files.add(missing);
    contents.set(missing, ''); // there, and nothing in it
    await addPrescription(db, { memberId: 'papa', visitDate: '2026-10-02', doctor: '', medicines: [], notes: '', photoPath: missing }, deps());
    await addPrescription(db, { memberId: 'papa', visitDate: '2026-10-03', doctor: '', medicines: [], notes: '', photoPath: null }, deps());

    const snapshot = await takeSnapshot(db, OLD_PHONE);
    expect(photosLeftOut(snapshot)).toBe(2);
    expect(await backupContents(db, JSON.parse(JSON.stringify(snapshot)))).toMatchObject({ prescriptions: 3, photos: 0, photosLeftOut: 2 });
  });
});

describe('restoreSnapshot', () => {
  /** Make the database refuse a statement, as a full disk does. */
  function failOn(sql: RegExp, firstArg?: string) {
    const run = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation((text, args) =>
      sql.test(text) && (firstArg === undefined || args?.[0] === firstArg) ? Promise.reject(new Error('SQLITE_FULL')) : run(text, args),
    );
  }

  async function snapshotFromOldPhone() {
    const old = createTestDb();
    await migrate(old);
    await seedFamily(old);
    const snapshot = await takeSnapshot(old, OLD_PHONE);
    await old.close();
    return snapshot;
  }

  it('puts everything back on the new phone, with the photo sealed in the database', async () => {
    const snapshot = await snapshotFromOldPhone();
    await restoreSnapshot(db, NEW_PHONE, JSON.parse(JSON.stringify(snapshot)));

    expect((await listMembers(db)).map((m) => m.name).sort()).toEqual(['Dadaji', 'Dadi', 'Papa']);
    // The tree as it was: couples, step parents, people who have died, "you", and ages still counted from the day they were typed.
    const papa = await getMember(db, 'papa', new Date(2026, 5, 1));
    expect(papa).toMatchObject({ parentIds: ['dadaji', 'dadi'], parentKinds: { dadaji: 'birth', dadi: 'step' }, age: 52, ageNotedOn: '2024-01-01' });
    expect(await getMember(db, 'dadi')).toMatchObject({ partnerIds: ['dadaji'], passedAway: true, bornOn: '1940-05', age: 80 });
    expect((await getMember(db, 'dadaji'))?.partnerIds).toEqual(['dadi']);
    expect(await getSetting(db, 'selfId')).toBe('papa');
    const [checkin] = await listCheckins(db, {});
    expect(checkin.doctorFeedback).toMatchObject({ verdict: 'agreed', note: 'BP check' });
    expect((await messagesFor(db, checkin.id)).map((m) => m.text)).toEqual(['Kya hua?', 'Chakkar']);
    const [rx] = await listPrescriptions(db, 'dadaji');
    expect(rx.photoPath).toBe(`file:///data/document/prescriptions/${NEW_PHONE}/rx-1.jpg`);
    expect(await photoUri(db, rx.photoPath as string)).toBe('data:image/jpeg;base64,UEhPVE8=');
    expect(files.has(rx.photoPath as string)).toBe(false);
    expect(await getSetting(db, 'easyReading')).toBe('on');
  });

  it('says what is in it first, the choice about the AI too, and writes nothing', async () => {
    const snapshot = await snapshotFromOldPhone();
    await expect(backupContents(db, snapshot)).resolves.toEqual({ people: 3, checkins: 1, prescriptions: 1, photos: 1, photosLeftOut: 0, ai: false });
    snapshot.tables.settings.push({ key: 'rxReading', value: 'on' });
    await expect(backupContents(db, snapshot)).resolves.toMatchObject({ ai: true });
    await expect(backupContents(db, { app: 'sukoon' })).rejects.toMatchObject({ reason: 'damaged' });
    await expect(backupContents(db, { ...snapshot, schema: 99 })).rejects.toMatchObject({ reason: 'newer' });
    expect(await listMembers(db)).toEqual([]);
  });

  it('replaces what was on the phone before', async () => {
    await saveMember(db, member({ id: 'someone', name: 'Someone' }));
    await restoreSnapshot(db, NEW_PHONE, await snapshotFromOldPhone());
    expect((await listMembers(db)).map((m) => m.id)).not.toContain('someone');
  });

  it('changes nothing for a snapshot missing a table, or with a member with no id', async () => {
    await saveMember(db, member({ id: 'keep', name: 'Keep' }));
    const good = await snapshotFromOldPhone();
    const { members: _members, ...withoutMembers } = good.tables;
    const broken = [
      { ...good, tables: withoutMembers },
      { ...good, tables: { ...good.tables, members: [{ name: 'No id' }] } },
      { ...good, app: 'other' },
      'not a snapshot',
    ];
    for (const snapshot of broken) {
      await expect(restoreSnapshot(db, NEW_PHONE, snapshot)).rejects.toMatchObject({ reason: 'damaged' });
    }
    expect((await listMembers(db)).map((m) => m.id)).toEqual(['keep']);
  });

  it('refuses a file of this version with any table missing, or a couple that cannot be one', async () => {
    const good = await snapshotFromOldPhone();
    for (const table of Object.keys(good.tables)) {
      const tables: Record<string, unknown> = { ...good.tables };
      delete tables[table];
      await expect(restoreSnapshot(db, NEW_PHONE, { ...good, tables })).rejects.toMatchObject({ reason: 'damaged' });
    }
    for (const couple of [{ a_id: 'dadi', b_id: 'dadaji' }, { a_id: 'dadi', b_id: 'dadi' }, { a_id: 'dadi' }, { a_id: 1, b_id: 2 }]) {
      const tables = { ...good.tables, member_partners: [couple] };
      await expect(restoreSnapshot(db, NEW_PHONE, { ...good, tables })).rejects.toMatchObject({ reason: 'damaged' });
    }
  });

  it('refuses values no Sukoon would have written, before anything is changed', async () => {
    await saveMember(db, member({ id: 'keep' }));
    const good = await snapshotFromOldPhone();
    const [first, ...rest] = good.tables.members;
    for (const bad of [{ ...first, name: { evil: true } }, { ...first, conditions: ['Diabetes'] }, { ...first, passed_away: true }]) {
      await expect(restoreSnapshot(db, NEW_PHONE, { ...good, tables: { ...good.tables, members: [bad, ...rest] } })).rejects.toMatchObject({ reason: 'damaged' });
    }
    for (const schema of [0, 5.5, -1, '6']) {
      await expect(restoreSnapshot(db, NEW_PHONE, { ...good, schema })).rejects.toMatchObject({ reason: 'damaged' });
    }
    expect((await listMembers(db)).map((m) => m.id)).toEqual(['keep']);
  });

  it('refuses a snapshot from a newer Sukoon', async () => {
    const good = await snapshotFromOldPhone();
    await expect(restoreSnapshot(db, NEW_PHONE, { ...good, schema: 99 })).rejects.toMatchObject({ reason: 'newer' });
  });

  it('never writes a column the app does not have', async () => {
    const good = await snapshotFromOldPhone();
    const sneaky = { ...good, tables: { ...good.tables, members: good.tables.members.map((m) => ({ ...m, 'id) VALUES (1); --': 'x' })) } };
    await expect(restoreSnapshot(db, NEW_PHONE, sneaky)).rejects.toMatchObject({ reason: 'damaged' });
  });

  it('leaves the old data as it was when a photo cannot be written', async () => {
    await saveMember(db, member({ id: 'keep', name: 'Keep' }));
    const snapshot = await snapshotFromOldPhone();
    failOn(/INSERT .*prescription_photos/);

    await expect(restoreSnapshot(db, NEW_PHONE, snapshot)).rejects.toThrow();
    expect((await listMembers(db)).map((m) => m.id)).toEqual(['keep']);
  });

  it("keeps the phone's own bookkeeping settings, such as the list of PDFs to clear, and a backup cannot plant them", async () => {
    await setSetting(db, 'reportFiles', '["file:///cache/Print/mine.pdf"]');
    const snapshot = await snapshotFromOldPhone();
    const planted = { ...snapshot, tables: { ...snapshot.tables, settings: [...snapshot.tables.settings, { key: 'reportFiles', value: '[]' }] } };

    await restoreSnapshot(db, NEW_PHONE, planted);

    expect(await getSetting(db, 'reportFiles')).toBe('["file:///cache/Print/mine.pdf"]');
    expect(await getSetting(db, 'easyReading')).toBe('on');
  });

  it("does not delete the phone's own photo when restoring on the same phone fails part-way", async () => {
    const snapshot = await snapshotFromOldPhone();
    const mine = `file:///data/document/prescriptions/${NEW_PHONE}/rx-1.jpg`;
    files.add(mine);
    contents.set(mine, 'TUlORQ==');
    await sealPhoto(db, mine);
    const twoPhotos = { ...snapshot, photos: { ...snapshot.photos, 'rx-2.jpg': 'VFdP' } };
    failOn(/INSERT .*prescription_photos/, 'rx-2.jpg');

    await expect(restoreSnapshot(db, NEW_PHONE, twoPhotos)).rejects.toThrow();
    expect(await sealedPhoto(db, mine)).toBe('TUlORQ==');
  });

  it('never points a restored prescription outside the photo folder', async () => {
    const snapshot = await snapshotFromOldPhone();
    const sneaky = {
      ...snapshot,
      tables: { ...snapshot.tables, prescriptions: snapshot.tables.prescriptions.map((row) => ({ ...row, photo_path: 'file:///data/document/prescriptions/x/..' })) },
    };
    await restoreSnapshot(db, NEW_PHONE, sneaky);
    expect((await listPrescriptions(db, 'dadaji'))[0].photoPath).toBeNull();
  });
});

// Backups already lying in people's Drives and chats. An older file has no table for what came later;
// that is an empty table, never a damaged file.
describe.each(OLD_VERSIONS)('a backup made by version %i', (version) => {
  /** The file as that version wrote it: only the tables it had, with the columns they had. */
  async function oldBackup() {
    const old = await oldDb(version);
    await seedOldFamily(old, version);
    const names = ['members', 'member_parents', 'checkins', 'messages', 'settings', ...(version >= 3 ? ['prescriptions'] : [])];
    const tables: Record<string, unknown[]> = {};
    for (const name of names) tables[name] = await old.all(`SELECT * FROM ${name}`);
    await old.close();
    return JSON.parse(JSON.stringify({ app: 'sukoon', schema: version, tables, photos: version >= 3 ? { 'rx-1.jpg': 'UEhPVE8=' } : {} }));
  }

  it('comes back whole', async () => {
    await restoreSnapshot(db, NEW_PHONE, await oldBackup());

    expect((await listMembers(db)).map((m) => m.id)).toEqual(['dadaji', 'papa', 'aarav']);
    expect(await getMember(db, 'papa')).toMatchObject({ parentIds: ['dadaji'], parentKinds: { dadaji: 'birth' }, partnerIds: [], passedAway: false, bornOn: null });
    const [checkin] = await listCheckins(db);
    expect(checkin).toMatchObject({ id: 'c1', complaint: 'acidity', light: 'green' });
    expect(checkin.doctorFeedback?.verdict).toBe(version >= 4 ? 'agreed' : undefined);
    expect(await messagesFor(db, 'c1')).toHaveLength(2);
    const prescriptions = await listPrescriptions(db, 'dadaji');
    expect(prescriptions.map((p) => p.doctor)).toEqual(version >= 3 ? ['Dr. Rao'] : []);
    if (version >= 3) expect(await photoUri(db, prescriptions[0].photoPath as string)).toBe('data:image/jpeg;base64,UEhPVE8=');
    expect(await getSetting(db, 'language')).toBe('English');
  });

  it('counts ages from the day it was restored', async () => {
    await restoreSnapshot(db, NEW_PHONE, await oldBackup());
    expect(await getMember(db, 'papa')).toMatchObject({ age: 59, ageNotedOn: dayOf(new Date()) });
  });

  it('lets go of the couples and of "you" from the family it replaces', async () => {
    await saveMember(db, member({ id: 'someone', partnerIds: ['other'] }));
    await saveMember(db, member({ id: 'other', partnerIds: ['someone'] }));
    await setSetting(db, 'selfId', 'someone');

    await restoreSnapshot(db, NEW_PHONE, await oldBackup());

    expect(await db.all('SELECT * FROM member_partners')).toEqual([]);
    expect(await getSetting(db, 'selfId')).toBeNull();
  });

  it('is still refused when a table that version did have is missing', async () => {
    const backup = await oldBackup();
    delete backup.tables.checkins;
    await expect(restoreSnapshot(db, NEW_PHONE, backup)).rejects.toMatchObject({ reason: 'damaged' });
  });

  it('is refused when it claims couples, which that version never had', async () => {
    const backup = await oldBackup();
    const couples = { ...backup, tables: { ...backup.tables, member_partners: [{ a_id: 'dadaji', b_id: 'papa' }] } };
    await expect(restoreSnapshot(db, NEW_PHONE, couples)).rejects.toMatchObject({ reason: 'damaged' });
  });
});
