/** @jest-environment node */
// The lists of check-ins the screens show: only as many as asked for, a page at a time for History,
// and never the ones that were opened and left with nothing said.

import {
  addMessage,
  deleteIfNothingSaid,
  deleteNothingSaid,
  finishCheckin,
  getCheckin,
  listCheckins,
  messagesFor,
  pageCheckins,
  setComplaint,
  startCheckin,
  unfinishedFor,
} from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import type { Light } from '../../src/domain/types';
import { suggestion } from './fixtures';
import { createTestDb } from './testDb';

let db: OpenDb;
let n = 0;

beforeEach(async () => {
  n = 0;
  db = createTestDb();
  await migrate(db);
});

afterEach(async () => {
  await db.close();
});

const at = (minute: number) => ({ newId: () => `c${++n}`, now: () => new Date(Date.UTC(2026, 11, 1, 10, minute)).toISOString() });
const idsOf = (rows: { id: string }[]) => rows.map((row) => row.id);

/** A finished check-in with something said in it. */
async function finished(memberId: string, minute: number, light: Light = 'green', complaint = '') {
  const id = await startCheckin(db, memberId, true, at(minute));
  await addMessage(db, id, { role: 'user', text: 'sir dard' }, at(minute));
  if (complaint !== '') await setComplaint(db, id, complaint);
  await finishCheckin(db, id, suggestion(light), at(minute));
  return id;
}

/** A check-in as it is when a chat is opened and left: only Sukoon's opening line. */
async function openedOnly(memberId: string, minute: number) {
  const id = await startCheckin(db, memberId, true, at(minute));
  await addMessage(db, id, { role: 'assistant', text: 'Kya takleef hai?' }, at(minute));
  return id;
}

describe('listCheckins', () => {
  it('gives only the newest few when asked, complaint included', async () => {
    await finished('papa', 1);
    const second = await finished('papa', 2, 'yellow', 'Fever');
    const third = await finished('dadi', 3, 'red', 'Chest pain');

    const recent = await listCheckins(db, { limit: 2 });

    expect(recent.map((c) => [c.id, c.complaint])).toEqual([
      [third, 'Chest pain'],
      [second, 'Fever'],
    ]);
    expect(idsOf(await listCheckins(db, { memberId: 'papa', limit: 1 }))).toEqual([second]);
  });

  // Looking at three people's chats and going back used to push a red result off Home.
  it('leaves out a check-in that was opened with nothing said, and does not count it', async () => {
    const red = await finished('papa', 1, 'red');
    await openedOnly('papa', 2);
    await openedOnly('dadi', 3);
    await startCheckin(db, 'mummy', true, at(4));

    expect(idsOf(await listCheckins(db))).toEqual([red]);
    expect(idsOf(await listCheckins(db, { limit: 1 }))).toEqual([red]);
  });

  it('keeps an unfinished one in which the person said something', async () => {
    const id = await openedOnly('papa', 1);
    await addMessage(db, id, { role: 'user', text: 'bukhar' }, at(1));

    expect(idsOf(await listCheckins(db))).toEqual([id]);
  });
});

describe('pageCheckins', () => {
  it('walks through everything once, newest first, and says when there is no more', async () => {
    const all: string[] = [];
    for (let minute = 1; minute <= 7; minute++) all.unshift(await finished(minute % 2 ? 'papa' : 'dadi', minute));

    const seen: string[] = [];
    let page = await pageCheckins(db, { limit: 3 });
    seen.push(...idsOf(page.checkins));
    while (page.next !== null) {
      page = await pageCheckins(db, { limit: 3, after: page.next });
      seen.push(...idsOf(page.checkins));
    }

    expect(seen).toEqual(all);
    expect(page.checkins).toHaveLength(1);
  });

  it('says there is no more when the last page is exactly full, and for nothing at all', async () => {
    expect(await pageCheckins(db, { limit: 2 })).toEqual({ checkins: [], next: null });
    await finished('papa', 1);
    await finished('papa', 2);
    expect((await pageCheckins(db, { limit: 2 })).next).toBeNull();
  });

  it('does not skip or repeat check-ins that began in the same instant', async () => {
    const a = await finished('papa', 1);
    const b = await finished('papa', 1);
    const c = await finished('papa', 1);

    const first = await pageCheckins(db, { limit: 2 });
    const second = await pageCheckins(db, { limit: 2, after: first.next! });

    expect([...idsOf(first.checkins), ...idsOf(second.checkins)]).toEqual([c, b, a]);
  });

  it('stays in its place when a check-in is added, or the last one shown is deleted', async () => {
    const a = await finished('papa', 1);
    const b = await finished('papa', 2);
    await finished('papa', 3);
    const first = await pageCheckins(db, { limit: 2 });

    await finished('papa', 9);
    await db.run('DELETE FROM checkins WHERE id = ?', [b]);

    expect(idsOf((await pageCheckins(db, { limit: 2, after: first.next! })).checkins)).toEqual([a]);
  });

  it('keeps to one person and one light', async () => {
    const want = await finished('papa', 1, 'red');
    await finished('papa', 2, 'green');
    await finished('dadi', 3, 'red');
    await openedOnly('papa', 4);

    expect(await pageCheckins(db, { limit: 5, memberId: 'papa', light: 'red' })).toMatchObject({ checkins: [{ id: want }], next: null });
  });
});

describe('clearing check-ins with nothing said', () => {
  it('takes one away with its opening line', async () => {
    const id = await openedOnly('papa', 1);

    await deleteIfNothingSaid(db, id);

    expect(await getCheckin(db, id)).toBeNull();
    expect(await messagesFor(db, id)).toEqual([]);
  });

  it('never touches one with the person\'s own words in it, or one with a result', async () => {
    const said = await openedOnly('papa', 1);
    await addMessage(db, said, { role: 'user', text: 'bukhar' }, at(1));
    const done = await openedOnly('dadi', 2);
    await finishCheckin(db, done, suggestion('green'), at(2));

    await deleteIfNothingSaid(db, said);
    await deleteIfNothingSaid(db, done);
    await deleteNothingSaid(db, new Date(2030, 0, 1));

    expect(await messagesFor(db, said)).toHaveLength(2);
    expect(await messagesFor(db, done)).toHaveLength(1);
    expect(await getCheckin(db, done)).not.toBeNull();
  });

  // It runs as the app opens. A chat the person has just opened is empty too, and must not lose its row.
  it('leaves one that was opened since', async () => {
    const old = await openedOnly('papa', 1);
    const open = await openedOnly('dadi', 5);

    await deleteNothingSaid(db, new Date(Date.UTC(2026, 11, 1, 10, 3)));

    expect(await getCheckin(db, old)).toBeNull();
    expect(await getCheckin(db, open)).not.toBeNull();
    expect(await messagesFor(db, open)).toHaveLength(1);
  });

  it('clears all the empty ones at once', async () => {
    await openedOnly('papa', 1);
    await openedOnly('dadi', 2);
    const kept = await finished('papa', 3);

    await deleteNothingSaid(db, new Date(2030, 0, 1));

    expect(await db.all('SELECT id FROM checkins')).toEqual([{ id: kept }]);
    expect(await db.all('SELECT DISTINCT checkin_id FROM messages')).toEqual([{ checkin_id: kept }]);
  });

  it('is still found when the same chat is opened again, so it can be replaced', async () => {
    const id = await openedOnly('papa', 1);
    expect((await unfinishedFor(db, 'papa'))?.id).toBe(id);
  });
});
