/** @jest-environment node */
// What a backup holds, and putting it back. Real in-memory database, pretend phone storage.

import { addMessage, finishCheckin, listCheckins, messagesFor, setDoctorFeedback, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { getMember, listMembers, saveMember } from '../../src/db/members';
import { migrate } from '../../src/db/migrations';
import { addPrescription, listPrescriptions } from '../../src/db/prescriptions';
import { getSetting, setSetting } from '../../src/db/settings';
import { restoreSnapshot, takeSnapshot } from '../../src/backup/snapshot';
import { photoUri, sealPhoto, sealedPhoto } from '../../src/prescriptions/photos';
import { member, suggestion } from '../db/fixtures';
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
  await saveMember(target, member({ id: 'papa', name: 'Papa', parentIds: ['dadaji'] }));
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
    expect(snapshot.tables.members).toHaveLength(2);
    expect(snapshot.tables.member_parents).toHaveLength(1);
    expect(snapshot.tables.checkins).toHaveLength(1);
    expect(snapshot.tables.messages).toHaveLength(2);
    expect(snapshot.tables.prescriptions).toHaveLength(1);
    expect(snapshot.photos).toEqual({ 'rx-1.jpg': 'UEhPVE8=' });
    const keys = snapshot.tables.settings.map((row) => row.key);
    expect(keys).toContain('easyReading');
    expect(keys).not.toContain('aiRestDay');
    expect(keys).not.toContain('reportFiles');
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

    expect((await listMembers(db)).map((m) => m.name).sort()).toEqual(['Dadaji', 'Papa']);
    expect((await getMember(db, 'papa'))?.parentIds).toEqual(['dadaji']);
    const [checkin] = await listCheckins(db, {});
    expect(checkin.doctorFeedback).toMatchObject({ verdict: 'agreed', note: 'BP check' });
    expect((await messagesFor(db, checkin.id)).map((m) => m.text)).toEqual(['Kya hua?', 'Chakkar']);
    const [rx] = await listPrescriptions(db, 'dadaji');
    expect(rx.photoPath).toBe(`file:///data/document/prescriptions/${NEW_PHONE}/rx-1.jpg`);
    expect(await photoUri(db, rx.photoPath as string)).toBe('data:image/jpeg;base64,UEhPVE8=');
    expect(files.has(rx.photoPath as string)).toBe(false);
    expect(await getSetting(db, 'easyReading')).toBe('on');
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
