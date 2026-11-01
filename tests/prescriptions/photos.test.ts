/** @jest-environment node */
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { saveMember } from '../../src/db/members';
import { addPrescription } from '../../src/db/prescriptions';
import { deletePhotos, savePhoto, sweepPhotos } from '../../src/prescriptions/photos';
import { member } from '../db/fixtures';
import { createTestDb } from '../db/testDb';
import { copied, deleted, directories, files, resetFiles, stuck, uncopyable, unlistable } from '../export/fakeFileSystem';

jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

const PICKED = 'file:///cache/ImagePicker/picked.jpg';
const ACCOUNT = 'user-1';
const FOLDER = 'file:///data/document/prescriptions/user-1';

beforeEach(() => {
  resetFiles();
  files.add(PICKED);
});

describe('savePhoto', () => {
  it("copies the picked image into the account's own prescriptions folder under a fresh name and returns where", async () => {
    const path = await savePhoto(PICKED, ACCOUNT);

    expect(path).toMatch(/^file:\/\/\/data\/document\/prescriptions\/user-1\/uuid-\d+\.jpg$/);
    expect(directories).toContain(FOLDER);
    expect(copied).toEqual([[PICKED, path]]);
    expect(files.has(path)).toBe(true);
    expect(files.has(PICKED)).toBe(true); // the picker's own file is left alone
  });

  it('keeps two accounts photos in two different folders', async () => {
    const mine = await savePhoto(PICKED, 'user-1');
    const theirs = await savePhoto(PICKED, 'user-2');

    expect(mine).toContain('/prescriptions/user-1/');
    expect(theirs).toContain('/prescriptions/user-2/');
  });

  it('gives two photos two different names', async () => {
    const first = await savePhoto(PICKED, ACCOUNT);
    const second = await savePhoto(PICKED, ACCOUNT);

    expect(first).not.toBe(second);
  });

  it('refuses an account id that could point outside its own folder, copying nothing', async () => {
    for (const bad of ['', '..', '../other', 'a/b', 'user 1']) {
      await expect(savePhoto(PICKED, bad)).rejects.toThrow();
    }
    expect(copied).toEqual([]);
    expect(directories.size).toBe(0);
  });

  it('throws when the image cannot be copied, leaving nothing behind', async () => {
    uncopyable.add(PICKED);

    await expect(savePhoto(PICKED, ACCOUNT)).rejects.toThrow();
    expect(copied).toEqual([]);
  });
});

describe('deletePhotos', () => {
  it('deletes each photo that is there', async () => {
    const a = await savePhoto(PICKED, ACCOUNT);
    const b = await savePhoto(PICKED, ACCOUNT);

    deletePhotos([a, b]);

    expect(deleted).toEqual([a, b]);
    expect(files.has(a) || files.has(b)).toBe(false);
    expect(files.has(PICKED)).toBe(true);
  });

  it('never throws: a missing photo or a locked one does not stop the rest', async () => {
    const locked = await savePhoto(PICKED, ACCOUNT);
    const fine = await savePhoto(PICKED, ACCOUNT);
    stuck.add(locked);

    expect(() => deletePhotos(['file:///data/document/prescriptions/gone.jpg', locked, fine])).not.toThrow();

    expect(deleted).toEqual([fine]);
  });

  it('does nothing for an empty list', () => {
    expect(() => deletePhotos([])).not.toThrow();
    expect(deleted).toEqual([]);
  });
});

describe('sweepPhotos', () => {
  let db: OpenDb;
  const OTHER_FOLDER = 'file:///data/document/prescriptions/user-2';
  const OLD_FLAT = 'file:///data/document/prescriptions';

  beforeEach(async () => {
    db = createTestDb();
    await migrate(db);
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62 }));
  });

  afterEach(async () => {
    await db.close();
  });

  const keep = (photoPath: string | null) =>
    addPrescription(db, { memberId: 'papa', visitDate: '2026-10-12', doctor: '', medicines: [], notes: '', photoPath });

  it("deletes the files in this account's folder that no prescription points to, and only those", async () => {
    const used = `${FOLDER}/used.jpg`;
    const orphan = `${FOLDER}/orphan.jpg`;
    const orphanToo = `${FOLDER}/orphan-too.jpg`;
    for (const uri of [used, orphan, orphanToo]) files.add(uri);
    await keep(used);
    await keep(null); // a prescription with no photo keeps nothing alive

    await sweepPhotos(db, ACCOUNT);

    expect(deleted.sort()).toEqual([orphan, orphanToo].sort());
    expect(files.has(used)).toBe(true);
  });

  it('never touches another account, the old shared folder, or a folder inside the account folder', async () => {
    const theirs = `${OTHER_FOLDER}/theirs.jpg`;
    const oldUnreferenced = `${OLD_FLAT}/old-unreferenced.jpg`;
    const oldReferenced = `${OLD_FLAT}/old-referenced.jpg`;
    const nested = `${FOLDER}/nested/inside.jpg`;
    for (const uri of [theirs, oldUnreferenced, oldReferenced, nested]) files.add(uri);
    directories.add(OTHER_FOLDER);
    directories.add(`${FOLDER}/nested`);
    await keep(oldReferenced); // an existing row that still points at the old flat folder

    await sweepPhotos(db, ACCOUNT);

    expect(deleted).toEqual([]);
    expect([theirs, oldUnreferenced, oldReferenced, nested].every((uri) => files.has(uri))).toBe(true);
  });

  it('does nothing, and does not throw, when the account has no folder yet', async () => {
    await expect(sweepPhotos(db, ACCOUNT)).resolves.toBeUndefined();
    expect(deleted).toEqual([]);
  });

  it('does not throw when the folder cannot be read, and deletes nothing', async () => {
    files.add(`${FOLDER}/orphan.jpg`);
    unlistable.add(FOLDER);

    await expect(sweepPhotos(db, ACCOUNT)).resolves.toBeUndefined();
    expect(deleted).toEqual([]);
  });

  it('does not throw, and deletes nothing, when the database cannot be read', async () => {
    files.add(`${FOLDER}/orphan.jpg`);
    jest.spyOn(db, 'all').mockRejectedValue(new Error('database is locked'));

    await expect(sweepPhotos(db, ACCOUNT)).resolves.toBeUndefined();
    expect(deleted).toEqual([]);
  });

  it('carries on past a file that will not delete', async () => {
    const locked = `${FOLDER}/a-locked.jpg`;
    const fine = `${FOLDER}/b-fine.jpg`;
    files.add(locked);
    files.add(fine);
    stuck.add(locked);

    await expect(sweepPhotos(db, ACCOUNT)).resolves.toBeUndefined();
    expect(deleted).toEqual([fine]);
  });

  it('does nothing for an account id that is not safe to build a path from', async () => {
    files.add('file:///data/document/prescriptions/orphan.jpg');

    await sweepPhotos(db, '..');

    expect(deleted).toEqual([]);
  });
});
