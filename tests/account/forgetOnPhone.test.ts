/** @jest-environment node */
// After the account is deleted on the server, everything of it on this phone goes too: the
// database's key (so the file can never be read again, whatever happens to it), the database file
// and the copies SQLite keeps beside it, the prescription photos, and the backups and doctor
// reports waiting in the cache. Nothing of any other account on the phone is touched.

import { forgetAccountOnPhone } from '../../src/account/forgetOnPhone';
import { deleted, files, resetFiles, stuck } from '../export/fakeFileSystem';

jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('expo-sqlite', () => ({ defaultDatabaseDirectory: 'file:///data/SQLite' }));
const mockDeleteItem = jest.fn(async (_name: string) => undefined);
jest.mock('expo-secure-store', () => ({ deleteItemAsync: (name: string) => mockDeleteItem(name) }));

const ME = '11111111-2222-3333-4444-555555555555';
const OTHER = '99999999-8888-7777-6666-555555555555';

function put(...uris: string[]) {
  for (const uri of uris) files.add(uri);
}

beforeEach(() => {
  resetFiles();
  mockDeleteItem.mockClear();
});

describe('forgetAccountOnPhone', () => {
  it("deletes the account's database key, so its file can never be read again", async () => {
    await forgetAccountOnPhone(ME);

    expect(mockDeleteItem).toHaveBeenCalledWith(`db-key-${ME}`);
    expect(mockDeleteItem).not.toHaveBeenCalledWith(`db-key-${OTHER}`);
  });

  it('deletes the database file, its companions and any set-aside copy, and no one else\'s', async () => {
    put(
      `file:///data/SQLite/sukoon-${ME}.db`,
      `file:///data/SQLite/sukoon-${ME}.db-wal`,
      `file:///data/SQLite/sukoon-${ME}.db-shm`,
      `file:///data/SQLite/sukoon-${ME}.db.unreadable-1700000000000`,
      `file:///data/SQLite/sukoon-${OTHER}.db`,
    );

    await forgetAccountOnPhone(ME);

    expect([...files]).toEqual([`file:///data/SQLite/sukoon-${OTHER}.db`]);
  });

  it("deletes the account's prescription photos, and no one else's", async () => {
    put(`file:///data/document/prescriptions/${ME}/a.jpg`, `file:///data/document/prescriptions/${OTHER}/b.jpg`);

    await forgetAccountOnPhone(ME);

    expect([...files]).toEqual([`file:///data/document/prescriptions/${OTHER}/b.jpg`]);
  });

  it('empties the cache, where backups and doctor reports wait to be shared', async () => {
    put('file:///cache/Sukoon-backup-2026-11-06.sukoon', 'file:///cache/Print/report-1.pdf');

    await forgetAccountOnPhone(ME);

    expect(deleted).toEqual(expect.arrayContaining(['file:///cache/Sukoon-backup-2026-11-06.sukoon', 'file:///cache/Print/report-1.pdf']));
    expect([...files]).toEqual([]);
  });

  it('carries on past a file that will not go, and never throws', async () => {
    put(`file:///data/SQLite/sukoon-${ME}.db`, `file:///data/SQLite/sukoon-${ME}.db-wal`, 'file:///cache/x.pdf');
    stuck.add(`file:///data/SQLite/sukoon-${ME}.db`);
    mockDeleteItem.mockRejectedValueOnce(new Error('keystore busy'));

    await expect(forgetAccountOnPhone(ME)).resolves.toBeUndefined();

    expect([...files]).toEqual([`file:///data/SQLite/sukoon-${ME}.db`]);
  });

  it('does nothing at all for an id that is not a user id', async () => {
    put('file:///data/SQLite/sukoon-.db', 'file:///cache/x.pdf');

    await forgetAccountOnPhone('../..');

    expect(mockDeleteItem).not.toHaveBeenCalled();
    expect(files.size).toBe(2);
  });
});
