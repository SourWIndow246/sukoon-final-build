// The sweep of the account's photo folder runs when the account's database is open.

import { render, waitFor } from '@testing-library/react-native';

import { getCheckin, startCheckin } from '../../src/db/checkins';
import { saveMember } from '../../src/db/members';
import { addPrescription } from '../../src/db/prescriptions';
import { PhotoSweep } from '../../src/prescriptions/PhotoSweep';
import { member } from '../db/fixtures';
import { deleted, directories, files, modified, resetFiles } from '../export/fakeFileSystem';
import { TEST_ACCOUNT_ID, closeDb, freshDb } from '../screens/currentDb';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);

const FOLDER = `file:///data/document/prescriptions/${TEST_ACCOUNT_ID}`;

beforeEach(() => {
  resetFiles();
});

afterEach(async () => {
  await closeDb();
});

describe('PhotoSweep', () => {
  it("deletes this account's unreferenced photos once, and shows nothing", async () => {
    const db = await freshDb();
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62 }));
    const used = `${FOLDER}/used.jpg`;
    const orphan = `${FOLDER}/orphan.jpg`;
    files.add(used);
    files.add(orphan);
    await addPrescription(db, {
      memberId: 'papa',
      visitDate: '2026-10-12',
      doctor: '',
      medicines: [],
      notes: '',
      photoPath: used,
    });

    const view = await render(<PhotoSweep />);

    await waitFor(() => expect(deleted).toEqual([orphan]));
    expect(files.has(used)).toBe(true);
    expect(view.toJSON()).toBeNull();
  });

  it('also clears camera leftovers and chats that were opened with nothing said', async () => {
    const db = await freshDb();
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62 }));
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await startCheckin(db, 'papa', true, { newId: () => 'empty', now: () => yesterday.toISOString() });
    const leftover = 'file:///cache/ImagePicker/photo.jpg';
    directories.add('file:///cache/ImagePicker');
    files.add(leftover);
    modified.set(leftover, yesterday.getTime());

    await render(<PhotoSweep />);

    await waitFor(async () => expect(await getCheckin(db, 'empty')).toBeNull());
    expect(deleted).toContain(leftover);
  });
});
