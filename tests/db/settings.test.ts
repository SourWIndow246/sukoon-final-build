/** @jest-environment node */
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { getSetting, setSetting } from '../../src/db/settings';
import { createTestDb } from './testDb';

let db: OpenDb;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

afterEach(async () => {
  await db.close();
});

describe('settings', () => {
  it('is null for a setting that was never saved', async () => {
    expect(await getSetting(db, 'appearance')).toBeNull();
  });

  it('saves and reads back each setting on its own', async () => {
    await setSetting(db, 'appearance', 'light');
    await setSetting(db, 'language', 'Hinglish');
    await setSetting(db, 'plus', 'true');

    expect(await getSetting(db, 'appearance')).toBe('light');
    expect(await getSetting(db, 'language')).toBe('Hinglish');
    expect(await getSetting(db, 'plus')).toBe('true');
  });

  it('saving again replaces the value instead of adding a second one', async () => {
    await setSetting(db, 'plus', 'true');
    await setSetting(db, 'plus', 'false');

    expect(await getSetting(db, 'plus')).toBe('false');
    expect(await db.all('SELECT key FROM settings')).toHaveLength(1);
  });
});
