/** @jest-environment node */
import {
  addMessage,
  finishCheckin,
  getCheckin,
  lastFinishedFor,
  listCheckins,
  messagesFor,
  restartCheckin,
  setComplaint,
  startCheckin,
  unfinishedFor,
  type CheckinDeps,
} from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { clockOf, ids, suggestion } from './fixtures';
import { createTestDb } from './testDb';

// The native module behind randomUUID does not exist under Jest, so Node's stands in.
jest.mock('expo-crypto', () => ({
  randomUUID: () => (jest.requireActual('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

let db: OpenDb;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

afterEach(async () => {
  await db.close();
});

/** Ids "c-1", "c-2", ... and the given times in order. */
const deps = (...times: string[]): CheckinDeps => ({ newId: ids('c'), now: clockOf(...times) });

const T1 = '2026-10-27T09:00:00.000Z';
const T2 = '2026-10-28T09:00:00.000Z';
const T3 = '2026-10-29T09:00:00.000Z';
const T4 = '2026-10-30T09:00:00.000Z';

describe('startCheckin / getCheckin', () => {
  it('starts an open check-in and returns its id', async () => {
    const id = await startCheckin(db, 'papa', true, deps(T1));

    expect(await getCheckin(db, id)).toEqual({
      id,
      memberId: 'papa',
      startedAt: T1,
      endedAt: null,
      complaint: '',
      light: null,
      triageSuggestion: null,
      practice: true,
      weather: null,
      doctorFeedback: null,
    });
  });

  it('remembers whether it is a practice conversation', async () => {
    const real = await startCheckin(db, 'papa', false, deps(T1));

    expect((await getCheckin(db, real))?.practice).toBe(false);
  });

  it('stores and reads back the weather; old rows read null', async () => {
    const weather = { tempC: 41, feelsLikeC: 44, humidity: 30, at: T1 };
    const d = deps(T1, T2, T3, T4);
    const withWeather = await startCheckin(db, 'papa', true, d, weather);
    const without = await startCheckin(db, 'papa', true, d);
    // A row from before the weather column existed has NULL there; a damaged value must not crash.
    const damaged = await startCheckin(db, 'papa', true, d);
    await db.run('UPDATE checkins SET weather = ? WHERE id = ?', ['{not json', damaged]);
    const wrongShape = await startCheckin(db, 'papa', true, d);
    await db.run('UPDATE checkins SET weather = ? WHERE id = ?', ['{"tempC":"hot"}', wrongShape]);

    expect((await getCheckin(db, withWeather))?.weather).toEqual(weather);
    expect((await getCheckin(db, without))?.weather).toBeNull();
    expect((await getCheckin(db, damaged))?.weather).toBeNull();
    expect((await getCheckin(db, wrongShape))?.weather).toBeNull();
  });

  it('returns null for a check-in that does not exist', async () => {
    expect(await getCheckin(db, 'nope')).toBeNull();
  });

  it('makes a fresh id each time when none is injected', async () => {
    const first = await startCheckin(db, 'papa', false);
    const second = await startCheckin(db, 'papa', false);

    expect(first).not.toBe(second);
    expect(first).toMatch(/\S/);
    expect(new Date((await getCheckin(db, first))!.startedAt).toString()).not.toBe('Invalid Date');
  });
});

describe('setComplaint', () => {
  it('stores what the person said was wrong', async () => {
    const id = await startCheckin(db, 'papa', false, deps(T1));

    await setComplaint(db, id, 'Chest feels tight since morning');

    expect((await getCheckin(db, id))?.complaint).toBe('Chest feels tight since morning');
  });
});

describe('restartCheckin', () => {
  it('dates an open check-in from now, keeping everything else about it', async () => {
    const id = await startCheckin(db, 'papa', true, deps(T1));
    await addMessage(db, id, { role: 'assistant', text: 'Hello' }, deps(T1));

    await restartCheckin(db, id, deps(T3));

    expect(await getCheckin(db, id)).toEqual({
      id,
      memberId: 'papa',
      startedAt: T3,
      endedAt: null,
      complaint: '',
      light: null,
      triageSuggestion: null,
      practice: true,
      weather: null,
      doctorFeedback: null,
    });
    expect((await messagesFor(db, id)).map((m) => m.text)).toEqual(['Hello']);
  });

  it('makes it the newest open check-in', async () => {
    const old = await startCheckin(db, 'papa', true, deps(T1));
    await startCheckin(db, 'papa', true, { newId: ids('d'), now: clockOf(T2) });

    await restartCheckin(db, old, deps(T3));

    expect((await unfinishedFor(db, 'papa'))?.id).toBe(old);
  });

  it('leaves a finished check-in as it was', async () => {
    const id = await startCheckin(db, 'papa', true, deps(T1));
    await finishCheckin(db, id, suggestion('green'), deps(T2));

    await restartCheckin(db, id, deps(T4));

    expect((await getCheckin(db, id))?.startedAt).toBe(T1);
  });

  it('does nothing for a check-in that does not exist', async () => {
    await expect(restartCheckin(db, 'nope', deps(T1))).resolves.toBeUndefined();
    expect(await listCheckins(db)).toEqual([]);
  });

  it('reads the clock itself when none is injected', async () => {
    const id = await startCheckin(db, 'papa', true, deps(T1));
    const before = Date.now();

    await restartCheckin(db, id);

    expect(Date.parse((await getCheckin(db, id))?.startedAt as string)).toBeGreaterThanOrEqual(before);
  });
});

describe('messages', () => {
  it('resumes unfinished check-in: three messages come back in the order they were sent', async () => {
    // Same timestamp on every message, so the order cannot come from the clock.
    const d = deps(T1);
    const id = await startCheckin(db, 'papa', false, d);
    await addMessage(db, id, { role: 'assistant', text: 'What is the problem?' }, d);
    await addMessage(db, id, { role: 'user', text: 'Fever' }, d);
    await addMessage(db, id, { role: 'assistant', text: 'How bad is it?', options: ['Mild', 'Severe'] }, d);

    const open = await unfinishedFor(db, 'papa');

    expect(open?.id).toBe(id);
    const messages = await messagesFor(db, open!.id);
    expect(messages.map((m) => [m.role, m.text, m.options])).toEqual([
      ['assistant', 'What is the problem?', []],
      ['user', 'Fever', []],
      ['assistant', 'How bad is it?', ['Mild', 'Severe']],
    ]);
    expect(messages.every((m) => m.checkinId === id && m.at === T1)).toBe(true);
  });

  it('keeps messages of different check-ins apart', async () => {
    const d = deps(T1);
    const a = await startCheckin(db, 'papa', false, d);
    const b = await startCheckin(db, 'mummy', false, d);
    await addMessage(db, a, { role: 'user', text: 'for a' }, d);
    await addMessage(db, b, { role: 'user', text: 'for b' }, d);

    expect((await messagesFor(db, a)).map((m) => m.text)).toEqual(['for a']);
    expect((await messagesFor(db, b)).map((m) => m.text)).toEqual(['for b']);
  });

  it('keeps quotes and Devanagari in message text and options', async () => {
    const d = deps(T1);
    const id = await startCheckin(db, 'papa', false, d);
    const text = `मुझे बुखार है, it's "high"`;
    const options = ['हाँ', "No, it's fine"];
    await addMessage(db, id, { role: 'user', text, options }, d);

    const [message] = await messagesFor(db, id);

    expect(message.text).toBe(text);
    expect(message.options).toEqual(options);
  });
});

describe('finishCheckin', () => {
  it('closes the check-in and stores the result as triage_suggestion JSON', async () => {
    const d = deps(T1, T2);
    const id = await startCheckin(db, 'papa', false, d);
    const result = suggestion('red', {
      heading: 'Go to hospital now',
      reasons: ['Chest pain'],
      practice: false,
    });

    await finishCheckin(db, id, result, d);

    const row = await db.first<{
      triage_suggestion: string;
      light: string;
      ended_at: string;
    }>('SELECT triage_suggestion, light, ended_at FROM checkins WHERE id = ?', [id]);
    expect(JSON.parse(row!.triage_suggestion)).toEqual(result);
    expect(row!.light).toBe('red');
    expect(row!.ended_at).toBe(T2);

    expect(await getCheckin(db, id)).toMatchObject({
      endedAt: T2,
      light: 'red',
      triageSuggestion: result,
    });
  });

  it('an unfinished check-in stops being unfinished once it has a result', async () => {
    const d = deps(T1, T2);
    const id = await startCheckin(db, 'papa', true, d);
    expect((await unfinishedFor(db, 'papa'))?.id).toBe(id);

    await finishCheckin(db, id, suggestion('green', { practice: true }), d);

    expect(await unfinishedFor(db, 'papa')).toBeNull();
  });
});

describe('unfinishedFor', () => {
  it('is null when the member has nothing open', async () => {
    expect(await unfinishedFor(db, 'papa')).toBeNull();
  });

  it('ignores other members and finished check-ins', async () => {
    const d = deps(T1, T2, T3, T4);
    const done = await startCheckin(db, 'papa', false, d);
    await finishCheckin(db, done, suggestion('green'), d);
    await startCheckin(db, 'mummy', false, d);

    expect(await unfinishedFor(db, 'papa')).toBeNull();
  });

  it('gives the newest when several are open', async () => {
    const d = deps(T1, T2);
    await startCheckin(db, 'papa', false, d);
    const newer = await startCheckin(db, 'papa', false, d);

    expect((await unfinishedFor(db, 'papa'))?.id).toBe(newer);
  });
});

describe('listCheckins', () => {
  async function seed() {
    // Started out of order on purpose: newest-first must follow started_at, not insertion order.
    const d = deps(T3, T1, T4, T2);
    const a = await startCheckin(db, 'papa', false, d); // T3
    const b = await startCheckin(db, 'mummy', false, d); // T1
    const c = await startCheckin(db, 'papa', false, d); // T4
    const e = await startCheckin(db, 'mummy', false, d); // T2
    const fin = deps(T4, T4, T4, T4);
    await finishCheckin(db, a, suggestion('red'), fin);
    await finishCheckin(db, b, suggestion('green'), fin);
    await finishCheckin(db, c, suggestion('green'), fin);
    await finishCheckin(db, e, suggestion('red'), fin);
    return { a, b, c, e };
  }

  it('lists every check-in newest first by start time', async () => {
    const { a, b, c, e } = await seed();

    expect((await listCheckins(db)).map((x) => x.id)).toEqual([c, a, e, b]);
  });

  it('filters by light', async () => {
    const { a, e, b, c } = await seed();

    expect((await listCheckins(db, { light: 'red' })).map((x) => x.id)).toEqual([a, e]);
    expect((await listCheckins(db, { light: 'green' })).map((x) => x.id)).toEqual([c, b]);
    expect(await listCheckins(db, { light: 'yellow' })).toEqual([]);
  });

  it('filters by member', async () => {
    const { a, c } = await seed();

    expect((await listCheckins(db, { memberId: 'papa' })).map((x) => x.id)).toEqual([c, a]);
  });

  it('filters by member and light together', async () => {
    const { a } = await seed();

    expect((await listCheckins(db, { memberId: 'papa', light: 'red' })).map((x) => x.id)).toEqual([a]);
  });

  it('puts check-ins that started in the same instant in the order they were made, newest first', async () => {
    const d = deps(T1);
    const first = await startCheckin(db, 'papa', false, d);
    const second = await startCheckin(db, 'papa', false, d);
    for (const id of [first, second]) await addMessage(db, id, { role: 'user', text: 'bukhar' }, d);

    expect((await listCheckins(db)).map((x) => x.id)).toEqual([second, first]);
  });
});

describe('lastFinishedFor', () => {
  it('is null when the member has never finished one', async () => {
    expect(await lastFinishedFor(db, 'papa')).toBeNull();

    await startCheckin(db, 'papa', false, deps(T1)); // open, so it does not count
    expect(await lastFinishedFor(db, 'papa')).toBeNull();
  });

  it('gives the newest finished check-in with its time, light and complaint', async () => {
    const d = deps(T1, T2, T3, T4, '2026-11-01T09:00:00.000Z');
    const old = await startCheckin(db, 'papa', false, d);
    await setComplaint(db, old, 'Cough');
    await finishCheckin(db, old, suggestion('yellow'), d);
    const recent = await startCheckin(db, 'papa', false, d);
    await setComplaint(db, recent, 'Chest pain');
    await finishCheckin(db, recent, suggestion('red'), d);
    await startCheckin(db, 'papa', false, d); // newest of all, but still open

    expect(await lastFinishedFor(db, 'papa')).toEqual({ endedAt: T4, light: 'red', complaint: 'Chest pain' });
  });

  it('gives an empty complaint when none was ever set', async () => {
    const d = deps(T1, T2);
    const id = await startCheckin(db, 'papa', false, d);
    await finishCheckin(db, id, suggestion('green'), d);

    expect(await lastFinishedFor(db, 'papa')).toEqual({ endedAt: T2, light: 'green', complaint: '' });
  });

  it('only looks at the member asked about', async () => {
    const d = deps(T1, T2);
    const id = await startCheckin(db, 'mummy', false, d);
    await finishCheckin(db, id, suggestion('green'), d);

    expect(await lastFinishedFor(db, 'papa')).toBeNull();
  });
});
