/** @jest-environment node */
// Correcting and deleting a saved prescription together with its photo: the new photo is locked into
// the database before the old one goes, and no plain file is left behind.

import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { addPrescription, getPrescription } from '../../src/db/prescriptions';
import { editPrescription, removePrescription, sealedPhoto } from '../../src/prescriptions/photos';
import { createTestDb } from '../db/testDb';
import { contents, files, resetFiles } from './fakeFileSystem';

jest.mock('expo-file-system', () => jest.requireActual('./fakeFileSystem').fileSystemMock);
jest.mock('expo-crypto', () => ({ randomUUID: () => 'rx' }));
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: { manipulate: () => { throw new Error('not here'); } }, SaveFormat: { JPEG: 'jpeg' } }));

const OLD = 'file:///data/document/prescriptions/u/old.jpg';
const NEW = 'file:///data/document/prescriptions/u/new.jpg';
const base = { memberId: 'papa', visitDate: '2026-10-12', doctor: '', medicines: ['Dolo'], notes: '', photoPath: OLD };

let db: OpenDb;

beforeEach(async () => {
  resetFiles();
  db = createTestDb();
  await migrate(db);
  await addPrescription(db, base, { newId: () => 'rx', now: () => '2026-10-12T10:00:00.000Z' });
  await db.run("INSERT INTO prescription_photos (name, data) VALUES ('old.jpg', 'T0xE')");
  files.add(NEW);
  contents.set(NEW, 'TkVX');
});

afterEach(() => db.close());

it('swaps the photo, leaving only the new one, locked in the database', async () => {
  await editPrescription(db, 'rx', { ...base, photoPath: NEW });

  expect(await sealedPhoto(db, NEW)).toBe('TkVX');
  expect(await sealedPhoto(db, OLD)).toBeNull();
  expect(files.size).toBe(0);
  expect((await getPrescription(db, 'rx'))?.photoPath).toBe(NEW);
});

it('keeps the new photo as a file, for the next sweep, when it cannot be locked away now', async () => {
  contents.delete(NEW); // reads as empty

  await editPrescription(db, 'rx', { ...base, photoPath: NEW });

  expect(files.has(NEW)).toBe(true);
  expect((await getPrescription(db, 'rx'))?.photoPath).toBe(NEW);
});

it('does not touch the photo when only the words changed', async () => {
  await editPrescription(db, 'rx', { ...base, notes: 'After food' });

  expect(await sealedPhoto(db, OLD)).toBe('T0xE');
  expect((await getPrescription(db, 'rx'))?.notes).toBe('After food');
});

it('deletes the prescription, its locked photo and a plain file that was never locked', async () => {
  files.add(OLD);

  await removePrescription(db, 'rx');

  expect(await getPrescription(db, 'rx')).toBeNull();
  expect(await sealedPhoto(db, OLD)).toBeNull();
  expect(files.has(OLD)).toBe(false);
});
