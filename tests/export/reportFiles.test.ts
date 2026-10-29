// Keeping track of the report PDFs Sukoon makes, and deleting them again. Against a real in-memory
// database and a pretend phone storage; the module must never throw, because it runs at the start
// of an export and at sign-out, and neither may be stopped by a file that will not go.

import type { OpenDb } from '../../src/db/Db';
import { getSetting, setSetting } from '../../src/db/settings';
import { deleteSavedReports, rememberReport } from '../../src/export/reportFiles';
import { closeDb, freshDb } from '../screens/currentDb';
import { deleted, files, resetFiles, stuck, touched } from './fakeFileSystem';

jest.mock('expo-file-system', () => jest.requireActual('./fakeFileSystem').fileSystemMock);

let db: OpenDb;

const A = 'file:///cache/Print/a.pdf';
const B = 'file:///cache/Print/b.pdf';

const saved = async () => JSON.parse((await getSetting(db, 'reportFiles')) ?? '[]') as string[];

beforeEach(async () => {
  db = await freshDb();
  resetFiles();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('rememberReport', () => {
  it('adds the file to the list, after the ones already there', async () => {
    await rememberReport(db, A);
    await rememberReport(db, B);

    expect(await saved()).toEqual([A, B]);
  });

  it('does not list the same file twice', async () => {
    await rememberReport(db, A);
    await rememberReport(db, A);

    expect(await saved()).toEqual([A]);
  });

  it('starts a fresh list when the saved one is damaged', async () => {
    await setSetting(db, 'reportFiles', '{"oops":');

    await rememberReport(db, A);

    expect(await saved()).toEqual([A]);
  });

  it('ignores anything in the saved list that is not a file address', async () => {
    await setSetting(db, 'reportFiles', JSON.stringify([42, null, { uri: A }, B]));

    await rememberReport(db, A);

    expect(await saved()).toEqual([B, A]);
  });

  it('lets the failure through, so the caller can tidy up', async () => {
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await expect(rememberReport(db, A)).rejects.toThrow('disk full');
  });
});

describe('deleteSavedReports', () => {
  it('deletes every file on the list and empties it', async () => {
    files.add(A);
    files.add(B);
    await setSetting(db, 'reportFiles', JSON.stringify([A, B]));

    await deleteSavedReports(db);

    expect(files.size).toBe(0);
    expect(deleted).toEqual([A, B]);
    expect(await saved()).toEqual([]);
  });

  it('touches nothing when nothing was ever saved', async () => {
    files.add('file:///cache/Print/not-ours.pdf');

    await deleteSavedReports(db);

    expect(touched).toEqual([]);
    expect(files.size).toBe(1);
  });

  it('only ever touches the files on its own list', async () => {
    files.add(A);
    files.add('file:///cache/Print/not-ours.pdf');
    await setSetting(db, 'reportFiles', JSON.stringify([A]));

    await deleteSavedReports(db);

    expect([...files]).toEqual(['file:///cache/Print/not-ours.pdf']);
    expect(touched).toEqual([A]);
  });

  it('keeps on the list a file it could not delete, and deletes the others', async () => {
    files.add(A);
    files.add(B);
    stuck.add(A);
    await setSetting(db, 'reportFiles', JSON.stringify([A, B]));

    await expect(deleteSavedReports(db)).resolves.toBeUndefined();

    expect(files.has(A)).toBe(true);
    expect(files.has(B)).toBe(false);
    expect(await saved()).toEqual([A]);
  });

  it('counts a file that is already gone as deleted', async () => {
    await setSetting(db, 'reportFiles', JSON.stringify([A]));

    await deleteSavedReports(db);

    expect(await saved()).toEqual([]);
  });

  it('does not throw when the list cannot be read', async () => {
    jest.spyOn(db, 'first').mockRejectedValue(new Error('disk error'));

    await expect(deleteSavedReports(db)).resolves.toBeUndefined();
  });

  it('does not throw when the list cannot be saved again', async () => {
    files.add(A);
    await setSetting(db, 'reportFiles', JSON.stringify([A]));
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await expect(deleteSavedReports(db)).resolves.toBeUndefined();
  });

  it('does not throw when the damaged list is not a list at all', async () => {
    await setSetting(db, 'reportFiles', '"just a string"');

    await expect(deleteSavedReports(db)).resolves.toBeUndefined();
    expect(touched).toEqual([]);
  });
});
