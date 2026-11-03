/** @jest-environment node */
// The line about Google's speech service is shown the first time voice typing is used, then not again.

import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { firstVoiceUse } from '../../src/voice/voiceNotice';
import { createTestDb } from '../db/testDb';

let db: OpenDb;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

afterEach(async () => {
  await db.close();
});

it('is true the first time only', async () => {
  expect(await firstVoiceUse(db)).toBe(true);
  expect(await firstVoiceUse(db)).toBe(false);
});

it('is true, without throwing, when the database cannot be read', async () => {
  jest.spyOn(db, 'first').mockRejectedValue(new Error('locked'));
  await expect(firstVoiceUse(db)).resolves.toBe(true);
});
