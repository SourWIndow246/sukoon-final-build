/** @jest-environment node */
import type { OpenDb } from '../../src/db/Db';
import {
  addMessage,
  deleteCheckin,
  getCheckin,
  messagesFor,
  startCheckin,
  type CheckinDeps,
} from '../../src/db/checkins';
import { migrate } from '../../src/db/migrations';
import { getMember, saveMember } from '../../src/db/members';
import { clockOf, ids, member } from './fixtures';
import { createTestDb } from './testDb';

let db: OpenDb;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  await saveMember(db, member({ id: 'dad' }));
});

afterEach(async () => {
  await db.close();
});

const deps = (): CheckinDeps => ({ newId: ids('x'), now: clockOf('2026-10-29T10:00:00.000Z') });

describe('deleteCheckin', () => {
  it('deletes the check-in and only its messages', async () => {
    const d = deps();
    const first = await startCheckin(db, 'dad', false, d);
    await addMessage(db, first, { role: 'user', text: 'chest feels tight' }, d);
    await addMessage(db, first, { role: 'assistant', text: 'How long?', options: ['Hours', 'Days'] }, d);
    const second = await startCheckin(db, 'dad', true, d);
    await addMessage(db, second, { role: 'user', text: 'practice' }, d);

    await deleteCheckin(db, first);

    expect(await getCheckin(db, first)).toBeNull();
    expect(await messagesFor(db, first)).toEqual([]);
    expect(await getCheckin(db, second)).not.toBeNull();
    expect((await messagesFor(db, second)).map((m) => m.text)).toEqual(['practice']);
    expect(await getMember(db, 'dad')).not.toBeNull();
  });

  it('does nothing for a check-in that is not there', async () => {
    const d = deps();
    const kept = await startCheckin(db, 'dad', false, d);

    await expect(deleteCheckin(db, 'nope')).resolves.toBeUndefined();

    expect(await getCheckin(db, kept)).not.toBeNull();
  });
});
