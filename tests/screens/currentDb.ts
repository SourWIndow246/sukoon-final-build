// The database the screen tests run against: a real, migrated, in-memory one per test, handed to
// every screen through the app's own useDb() hook. A test file connects the two with
//   jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
// This file imports nothing from the app, so that mock factory cannot loop back into itself.

import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { createTestDb } from '../db/testDb';

let current: OpenDb | null = null;

/** Start the test with an empty, fully migrated database and return it. */
export async function freshDb(): Promise<OpenDb> {
  await closeDb();
  const db = createTestDb();
  await migrate(db);
  current = db;
  return db;
}

export async function closeDb(): Promise<void> {
  const db = current;
  current = null;
  await db?.close();
}

/** The account every screen test is signed in as. */
export const TEST_ACCOUNT_ID = 'test-account';

/** Stands in for src/db/DbProvider: every screen gets the test database from useDb(). */
export const dbProviderMock = {
  useAccountId: () => TEST_ACCOUNT_ID,
  useDb: () => {
    if (!current) throw new Error('freshDb() was not called before rendering');
    return current;
  },
};
