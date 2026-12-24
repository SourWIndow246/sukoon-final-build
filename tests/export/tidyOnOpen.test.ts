/** @jest-environment node */
import { addMessage, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { tidyOnOpen } from '../../src/export/tidyOnOpen';
import { rememberReport } from '../../src/export/reportFiles';
import { createTestDb } from '../db/testDb';
import { files, modified, resetFiles } from './fakeFileSystem';

jest.mock('expo-file-system', () => jest.requireActual('./fakeFileSystem').fileSystemMock);
jest.mock('expo-crypto', () => ({ randomUUID: jest.requireActual('node:crypto').randomUUID }));

const NOW = new Date(2026, 11, 24, 12, 0);
const LEFT = ['file:///cache/Print/old.pdf', 'file:///cache/ImagePicker/a.jpg', 'file:///data/document/prescriptions/user-1/orphan.jpg'];

let db: OpenDb;

beforeEach(async () => {
  resetFiles();
  db = createTestDb();
  await migrate(db);
  for (const uri of LEFT) {
    files.add(uri);
    modified.set(uri, NOW.getTime() - 3 * 60 * 60 * 1000);
  }
  await rememberReport(db, LEFT[0]);
  const at = { newId: () => 'left', now: () => new Date(2026, 11, 23).toISOString() };
  await startCheckin(db, 'papa', true, at);
  await addMessage(db, 'left', { role: 'assistant', text: 'Kya takleef hai?' });
});

afterEach(() => db.close());

it('clears everything left behind last time', async () => {
  await tidyOnOpen(db, 'user-1', NOW);

  expect([...files]).toEqual([]);
  expect(await db.all('SELECT id FROM checkins')).toEqual([]);
});

it('never throws, and still clears the files, when the database refuses', async () => {
  const full = { ...db, tx: () => Promise.reject(new Error('disk full')) };

  await expect(tidyOnOpen(full, 'user-1', NOW)).resolves.toBeUndefined();

  expect([...files]).toEqual([]);
});
