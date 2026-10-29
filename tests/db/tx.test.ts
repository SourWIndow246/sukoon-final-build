/** @jest-environment node */
// Transactions that are started while another is still running. The phone has one
// connection, so two BEGINs at once must queue instead of undoing each other's work.
import { addMessage, getCheckin, messagesFor, startCheckin, type CheckinDeps } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { getMember, listMembers, removeMember, saveMember } from '../../src/db/members';
import { getSetting, setSetting } from '../../src/db/settings';
import { clockOf, ids, member } from './fixtures';
import { createTestDb } from './testDb';

let db: OpenDb;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

afterEach(async () => {
  await db.close();
});

const deps = (): CheckinDeps => ({ newId: ids('x'), now: clockOf('2026-10-29T10:00:00.000Z') });

describe('overlapping transactions', () => {
  it('two saves started together both complete, with their parents', async () => {
    await Promise.all([
      saveMember(db, member({ id: 'kid-1', parentIds: ['mum', 'dad'] })),
      saveMember(db, member({ id: 'kid-2', parentIds: ['dad'] })),
    ]);

    expect((await listMembers(db)).map((m) => [m.id, m.parentIds])).toEqual([
      ['kid-1', ['mum', 'dad']],
      ['kid-2', ['dad']],
    ]);
  });

  it('a remove and a save started together both complete in full', async () => {
    await saveMember(db, member({ id: 'dad' }));
    await saveMember(db, member({ id: 'kid', parentIds: ['dad'] }));
    const d = deps();
    const checkin = await startCheckin(db, 'dad', false, d);
    await addMessage(db, checkin, { role: 'user', text: 'chest feels tight' }, d);

    await Promise.all([
      removeMember(db, 'dad'),
      saveMember(db, member({ id: 'cousin', parentIds: ['aunt'] })),
    ]);

    expect(await getMember(db, 'dad')).toBeNull();
    expect(await getCheckin(db, checkin)).toBeNull();
    expect(await messagesFor(db, checkin)).toEqual([]);
    expect((await getMember(db, 'kid'))?.parentIds).toEqual([]);
    expect((await getMember(db, 'cousin'))?.parentIds).toEqual(['aunt']);
  });

  it('a transaction that fails does not undo one started alongside it', async () => {
    const failing = db.tx(async () => {
      await setSetting(db, 'plus', 'true');
      await Promise.resolve();
      throw new Error('boom');
    });
    const saving = saveMember(db, member({ id: 'kid', parentIds: ['mum'] }));

    await expect(failing).rejects.toThrow('boom');
    await saving;

    expect((await getMember(db, 'kid'))?.parentIds).toEqual(['mum']);
    expect(await getSetting(db, 'plus')).toBeNull(); // the failed one was undone, and only that one
  });

  it('a failed transaction does not block the ones after it', async () => {
    await expect(
      db.tx(async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    await saveMember(db, member({ id: 'kid' }));

    expect(await getMember(db, 'kid')).not.toBeNull();
  });
});
