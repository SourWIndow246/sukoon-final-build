/** @jest-environment node */
import { deletePhotos, savePhoto } from '../../src/prescriptions/photos';
import { copied, deleted, directories, files, resetFiles, stuck, uncopyable } from '../export/fakeFileSystem';

jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

const PICKED = 'file:///cache/ImagePicker/picked.jpg';

beforeEach(() => {
  resetFiles();
  files.add(PICKED);
});

describe('savePhoto', () => {
  it('copies the picked image into the prescriptions folder under a fresh name and returns where', async () => {
    const path = await savePhoto(PICKED);

    expect(path).toMatch(/^file:\/\/\/data\/document\/prescriptions\/uuid-\d+\.jpg$/);
    expect(directories).toContain('file:///data/document/prescriptions');
    expect(copied).toEqual([[PICKED, path]]);
    expect(files.has(path)).toBe(true);
    expect(files.has(PICKED)).toBe(true); // the picker's own file is left alone
  });

  it('gives two photos two different names', async () => {
    const first = await savePhoto(PICKED);
    const second = await savePhoto(PICKED);

    expect(first).not.toBe(second);
  });

  it('throws when the image cannot be copied, leaving nothing behind', async () => {
    uncopyable.add(PICKED);

    await expect(savePhoto(PICKED)).rejects.toThrow();
    expect(copied).toEqual([]);
  });
});

describe('deletePhotos', () => {
  it('deletes each photo that is there', async () => {
    const a = await savePhoto(PICKED);
    const b = await savePhoto(PICKED);

    deletePhotos([a, b]);

    expect(deleted).toEqual([a, b]);
    expect(files.has(a) || files.has(b)).toBe(false);
    expect(files.has(PICKED)).toBe(true);
  });

  it('never throws: a missing photo or a locked one does not stop the rest', async () => {
    const locked = await savePhoto(PICKED);
    const fine = await savePhoto(PICKED);
    stuck.add(locked);

    expect(() => deletePhotos(['file:///data/document/prescriptions/gone.jpg', locked, fine])).not.toThrow();

    expect(deleted).toEqual([fine]);
  });

  it('does nothing for an empty list', () => {
    expect(() => deletePhotos([])).not.toThrow();
    expect(deleted).toEqual([]);
  });
});
