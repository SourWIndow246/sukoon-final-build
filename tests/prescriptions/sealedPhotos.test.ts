/** @jest-environment node */
// Prescription photos are kept inside the encrypted database, never as a plain file for longer than
// the form that took them is open.
import { ImageManipulator } from 'expo-image-manipulator';

import { restoreSnapshot, takeSnapshot } from '../../src/backup/snapshot';
import type { OpenDb } from '../../src/db/Db';
import { removeMember, saveMember } from '../../src/db/members';
import { migrate } from '../../src/db/migrations';
import { addPrescription, listPrescriptions } from '../../src/db/prescriptions';
import { photoUri, savePhoto, sealPhoto, sweepPhotos } from '../../src/prescriptions/photos';
import { member } from '../db/fixtures';
import { createTestDb } from '../db/testDb';
import { contents, files, resetFiles, stuck } from '../export/fakeFileSystem';

jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: { manipulate: jest.fn() }, SaveFormat: { JPEG: 'jpeg' } }));
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);

const FOLDER = 'file:///data/document/prescriptions/user-1';
const PHOTO = `${FOLDER}/rx-1.jpg`;
const DATA = 'UEhPVE8=';

let db: OpenDb;

const put = (uri: string, data = DATA) => {
  files.add(uri);
  contents.set(uri, data);
};
const keep = (photoPath: string, target = db) =>
  addPrescription(target, { memberId: 'papa', visitDate: '2026-10-12', doctor: '', medicines: [], notes: '', photoPath });
const sealed = async () => (await db.all<{ name: string }>('SELECT name FROM prescription_photos')).map((row) => row.name);

beforeEach(async () => {
  resetFiles();
  // No smaller copy unless a test says so.
  jest.mocked(ImageManipulator.manipulate).mockReset().mockImplementation(() => {
    throw new Error('no image');
  });
  db = createTestDb();
  await migrate(db);
  await saveMember(db, member({ id: 'papa' }));
});
afterEach(async () => {
  jest.restoreAllMocks();
  await db.close();
});

describe('sealPhoto', () => {
  it('moves the photo into the database and deletes the file', async () => {
    put(PHOTO);
    await sealPhoto(db, PHOTO);
    expect(files.has(PHOTO)).toBe(false);
    expect(await photoUri(db, PHOTO)).toBe(`data:image/jpeg;base64,${DATA}`);
  });

  it('keeps a smaller copy when the phone can make one, and leaves no other file behind', async () => {
    put(PHOTO, 'QklH');
    const small = 'file:///cache/ImageManipulator/small.jpg';
    jest.mocked(ImageManipulator.manipulate).mockReturnValue({
      renderAsync: async () => ({
        saveAsync: async () => {
          files.add(small);
          return { uri: small, base64: 'U01BTEw=', width: 1, height: 1 };
        },
      }),
    } as never);
    await sealPhoto(db, PHOTO);
    expect(await photoUri(db, PHOTO)).toBe('data:image/jpeg;base64,U01BTEw=');
    expect([...files]).toEqual([]);
  });

  it('keeps the file when the database will not take it, or the file reads as nothing', async () => {
    put(PHOTO);
    const run = jest.spyOn(db, 'run').mockRejectedValueOnce(new Error('disk full'));
    await expect(sealPhoto(db, PHOTO)).rejects.toThrow();
    expect(files.has(PHOTO)).toBe(true);
    run.mockRestore();

    put(PHOTO, '');
    await expect(sealPhoto(db, PHOTO)).rejects.toThrow();
    expect(files.has(PHOTO)).toBe(true);
  });
});

it('photoUri falls back to the file for a photo that is not sealed yet', async () => {
  expect(await photoUri(db, PHOTO)).toBe(PHOTO);
});

describe('sweepPhotos', () => {
  it('seals photos saved before this version, in the account folder or the old shared one', async () => {
    const loose = 'file:///data/document/prescriptions/old.jpg';
    put(PHOTO);
    put(loose, 'T0xE');
    await keep(PHOTO);
    await keep(loose);

    await sweepPhotos(db, 'user-1');

    expect((await sealed()).sort()).toEqual(['old.jpg', 'rx-1.jpg']);
    expect([...files]).toEqual([]);
  });

  it('deletes a plain file whose photo is already sealed, without sealing it again', async () => {
    put(PHOTO);
    await keep(PHOTO);
    stuck.add(PHOTO);
    await sweepPhotos(db, 'user-1');
    expect(files.has(PHOTO)).toBe(true); // it would not go this time
    stuck.clear();
    contents.set(PHOTO, 'Q0hBTkdFRA==');
    await sweepPhotos(db, 'user-1');
    expect(files.has(PHOTO)).toBe(false);
    expect(await photoUri(db, PHOTO)).toBe(`data:image/jpeg;base64,${DATA}`);
  });

  it('drops sealed photos no prescription points to', async () => {
    put(PHOTO);
    await sealPhoto(db, PHOTO);
    await sweepPhotos(db, 'user-1');
    expect(await sealed()).toEqual([]);
  });
});

it("removing a member removes their photos from the database, and nobody else's", async () => {
  await saveMember(db, member({ id: 'maa' }));
  const hers = `${FOLDER}/rx-2.jpg`;
  put(PHOTO);
  put(hers);
  await keep(PHOTO);
  await addPrescription(db, { memberId: 'maa', visitDate: '2026-10-12', doctor: '', medicines: [], notes: '', photoPath: hers });
  await sealPhoto(db, PHOTO);
  await sealPhoto(db, hers);
  await removeMember(db, 'papa');
  expect(await sealed()).toEqual(['rx-2.jpg']);
});

it('a backup carries sealed photos, and restoring writes no plain file', async () => {
  put(PHOTO);
  await keep(PHOTO);
  await sealPhoto(db, PHOTO);
  const snapshot = await takeSnapshot(db, 'user-1');
  expect(snapshot.photos).toEqual({ 'rx-1.jpg': DATA });

  const other = createTestDb();
  await migrate(other);
  await restoreSnapshot(other, 'user-2', JSON.parse(JSON.stringify(snapshot)));
  const [rx] = await listPrescriptions(other, 'papa');
  expect(await photoUri(other, rx.photoPath as string)).toBe(`data:image/jpeg;base64,${DATA}`);
  expect([...files]).toEqual([]);
  await other.close();
});

it("savePhoto clears the picker's own copy from the cache, but never a file elsewhere", async () => {
  put('file:///cache/ImagePicker/a.jpg');
  put('file:///data/elsewhere/b.jpg');
  await savePhoto('file:///cache/ImagePicker/a.jpg', 'user-1');
  await savePhoto('file:///data/elsewhere/b.jpg', 'user-1');
  expect(files.has('file:///cache/ImagePicker/a.jpg')).toBe(false);
  expect(files.has('file:///data/elsewhere/b.jpg')).toBe(true);
});
