/** @jest-environment node */
// careSession with the real practice engine and a real in-memory database: the weather a check-in
// is begun with is saved on its row, and a check-in picked up again replays to the same turn.

import {
  beginCheckin,
  openCheckin,
  persistTurn,
  resumeCheckin,
  type ResumeOffer,
} from '../../src/chat/careSession';
import { addMessage, getCheckin, messagesFor, unfinishedFor } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { saveMember } from '../../src/db/members';
import { addPrescription } from '../../src/db/prescriptions';
import { setSetting } from '../../src/db/settings';
import { heatTip, prescriptionLine, weatherLine } from '../../src/domain/careCopy';
import { questionBanks } from '../../src/domain/questions';
import type { Member } from '../../src/domain/types';
import type { CareEngine, EngineTurn } from '../../src/engine/CareEngine';
import { PracticeEngine } from '../../src/engine/PracticeEngine';
import type { Weather } from '../../src/weather/weather';
import { member } from '../db/fixtures';
import { createTestDb } from '../db/testDb';

// The native module behind randomUUID does not exist under Jest, so Node's stands in.
jest.mock('expo-crypto', () => ({
  randomUUID: () => (jest.requireActual('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const HOT: Weather = { tempC: 41, feelsLikeC: 44, humidity: 30, at: '2026-10-29T06:30:00.000Z' };
const papa = member({ id: 'papa', name: 'Papa', age: 62 });

let db: OpenDb;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  await saveMember(db, papa);
});

afterEach(async () => {
  await db.close();
});

const option = (q: number, i: number) => questionBanks.English[q].options[i];

/** What a person sends, in order: the complaint, then calm answers to all eight questions. */
const CALM = [
  'I feel tired',
  option(0, 0),
  'since last night',
  'all over',
  option(3, 0),
  option(4, 0),
  option(5, 0),
  option(6, 0),
  option(7, 0),
];

/** One answer the way the chat does it: save it, work out the reply, save that. */
async function send(engine: CareEngine, checkinId: string, text: string): Promise<EngineTurn> {
  await addMessage(db, checkinId, { role: 'user', text });
  const turn = await engine.reply(text);
  await persistTurn(db, checkinId, turn);
  return turn;
}

async function offerFor(member: Member): Promise<ResumeOffer> {
  const checkin = await unfinishedFor(db, member.id);
  if (checkin === null) throw new Error('expected an open check-in');
  return { member, checkin, stored: await messagesFor(db, checkin.id), startLanguage: 'English' };
}

describe('beginCheckin', () => {
  it('stores the weather it is given, and opens with it', async () => {
    const session = await beginCheckin(db, papa, new PracticeEngine(), 'English', HOT);

    expect((await getCheckin(db, session.checkinId))?.weather).toEqual(HOT);
    expect(session.turn.message).toContain(weatherLine(HOT, 'English'));
    expect((await messagesFor(db, session.checkinId))[0].text).toBe(session.turn.message);
  });

  it('stores no weather, and opens as before, when it is given none', async () => {
    const session = await beginCheckin(db, papa, new PracticeEngine(), 'English');

    expect((await getCheckin(db, session.checkinId))?.weather).toBeNull();
    expect(session.turn.message).not.toContain('Weather');
  });
});

describe('the latest prescription', () => {
  const rx = (visitDate: string, doctor: string) => ({
    memberId: 'papa',
    visitDate,
    doctor,
    medicines: ['Paracetamol'],
    notes: '',
    photoPath: null,
  });

  it('beginCheckin passes the latest prescription to the engine', async () => {
    await addPrescription(db, rx('2026-08-01', 'Dr Rao'));
    await addPrescription(db, rx('2026-10-12', 'Dr Sharma'));
    const engine = new PracticeEngine();
    const start = jest.spyOn(engine, 'start');

    const session = await beginCheckin(db, papa, engine, 'English', HOT);

    expect(start.mock.calls[0][0].latestPrescription).toEqual({ visitDate: '2026-10-12', doctor: 'Dr Sharma' });
    const line = prescriptionLine({ visitDate: '2026-10-12', doctor: 'Dr Sharma' }, 'English');
    expect(session.turn.message).toContain(line);
    // The question an elderly reader must answer is the last thing they read.
    expect(session.turn.message.endsWith('What is troubling Papa today?')).toBe(true);
    expect((await messagesFor(db, session.checkinId))[0].text).toBe(session.turn.message);
  });

  it('passes nothing, and opens as before, when the person has no prescription', async () => {
    const engine = new PracticeEngine();
    const start = jest.spyOn(engine, 'start');

    const session = await beginCheckin(db, papa, engine, 'English');

    expect(start.mock.calls[0][0].latestPrescription).toBeUndefined();
    expect(session.turn.message).not.toContain('prescription');
  });

  it('a resumed check-in is given the latest prescription too, and still ends on the same turn', async () => {
    const first = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, first, 'English');
    let original: EngineTurn | undefined;
    for (const text of CALM.slice(0, 4)) original = await send(first, checkinId, text);
    await addPrescription(db, rx('2026-10-12', 'Dr Sharma'));
    const replayEngine = new PracticeEngine();
    const start = jest.spyOn(replayEngine, 'start');

    const resumed = await resumeCheckin(db, await offerFor(papa), replayEngine);

    expect(start.mock.calls[0][0].latestPrescription).toEqual({ visitDate: '2026-10-12', doctor: 'Dr Sharma' });
    expect(resumed.turn).toEqual(original);
    // What was said the first time is what stays on screen.
    expect(resumed.messages[0].text).not.toContain('prescription');
  });
});

describe('resumeCheckin', () => {
  it('passes the stored weather, so the replay ends on the same turn', async () => {
    const first = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, first, 'English', HOT);
    // Part-way: the complaint and the first five answers.
    let original: EngineTurn | undefined;
    for (const text of CALM.slice(0, 6)) original = await send(first, checkinId, text);

    const replayEngine = new PracticeEngine();
    const start = jest.spyOn(replayEngine, 'start');
    const resumed = await resumeCheckin(db, await offerFor(papa), replayEngine);

    expect(resumed.turn).toEqual(original);
    expect(resumed.messages.at(-1)?.text).toBe(original?.message);
    // The engine was started again with the stored weather, so its replayed opening says it...
    const replayedOpening = (await start.mock.results[0].value) as EngineTurn;
    expect(replayedOpening.message).toContain(weatherLine(HOT, 'English'));
    expect(replayedOpening.message).toBe(resumed.messages[0].text);
    // ...and so does the stored opening the screen shows.
    expect(resumed.messages[0].text).toContain(weatherLine(HOT, 'English'));
    expect((await messagesFor(db, resumed.checkinId))[0].text).toContain(weatherLine(HOT, 'English'));
    expect(resumed.messages.map((m) => m.text)).toEqual((await messagesFor(db, resumed.checkinId)).map((m) => m.text));

    // And on to the end: the heat tip is in the result of the resumed check-in too.
    let end: EngineTurn = resumed.turn;
    const engine = new PracticeEngine();
    const again = await resumeCheckin(db, await offerFor(papa), engine);
    for (const text of CALM.slice(6)) end = await send(engine, again.checkinId, text);
    expect(end.result?.light).toBe('green');
    expect(end.result?.doNow[0]).toBe(heatTip('English'));
  });

  it('a check-in with no stored weather replays with none', async () => {
    const first = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, first, 'English');
    let original: EngineTurn | undefined;
    for (const text of CALM.slice(0, 4)) original = await send(first, checkinId, text);

    const resumed = await resumeCheckin(db, await offerFor(papa), new PracticeEngine());

    expect(resumed.turn).toEqual(original);
  });
});

describe('openCheckin', () => {
  it('looks up the weather for a new check-in and stores it', async () => {
    const lookup = jest.fn(async () => HOT);

    const opening = await openCheckin(db, 'papa', new PracticeEngine(), lookup);

    expect(lookup).toHaveBeenCalledTimes(1);
    if (opening.kind !== 'ready') throw new Error('expected a ready session');
    expect((await getCheckin(db, opening.session.checkinId))?.weather).toEqual(HOT);
  });

  it('does not look the weather up when a check-in is offered back', async () => {
    const first = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, first, 'English', HOT);
    await send(first, checkinId, CALM[0]);
    const lookup = jest.fn(async () => null);

    const opening = await openCheckin(db, 'papa', new PracticeEngine(), lookup);

    expect(opening.kind).toBe('ask');
    expect(lookup).not.toHaveBeenCalled();
  });

  describe('a check-in left with nothing said', () => {
    const rx = {
      memberId: 'papa',
      visitDate: '2026-10-12',
      doctor: 'Dr Sharma',
      medicines: ['Paracetamol'],
      notes: '',
      photoPath: null,
    };

    beforeEach(async () => {
      await setSetting(db, 'language', 'English');
    });

    async function openReady(weatherNow: () => Promise<Weather | null>) {
      const opening = await openCheckin(db, 'papa', new PracticeEngine(), weatherNow);
      if (opening.kind !== 'ready') throw new Error('expected a ready session');
      return opening.session;
    }

    it('is replaced, so a prescription added since is in the new opening', async () => {
      const first = await openReady(async () => null);
      expect(first.turn.message).not.toContain('prescription');
      await addPrescription(db, rx);

      const second = await openReady(async () => null);

      expect(second.checkinId).not.toBe(first.checkinId);
      expect(second.messages).toHaveLength(1);
      expect(second.turn.message).toContain(prescriptionLine({ visitDate: '2026-10-12', doctor: 'Dr Sharma' }, 'English'));
      expect(second.messages[0].text).toBe(second.turn.message);
      expect((await messagesFor(db, second.checkinId))[0].text).toBe(second.turn.message);
    });

    it('is replaced, so weather switched on since is in the new opening and stored', async () => {
      const first = await openReady(async () => null);
      expect(first.turn.message).not.toContain('Weather');

      const second = await openReady(async () => HOT);

      expect(second.turn.message).toContain(weatherLine(HOT, 'English'));
      expect((await getCheckin(db, second.checkinId))?.weather).toEqual(HOT);
    });

    it('never piles up: exactly one unfinished check-in, and the old one and its messages are gone', async () => {
      const first = await openReady(async () => null);
      await openReady(async () => null);
      const third = await openReady(async () => null);

      expect(await getCheckin(db, first.checkinId)).toBeNull();
      expect(await messagesFor(db, first.checkinId)).toEqual([]);
      const rows = await db.all<{ id: string }>('SELECT id FROM checkins WHERE member_id = ?', ['papa']);
      expect(rows.map((r) => r.id)).toEqual([third.checkinId]);
      expect((await unfinishedFor(db, 'papa'))?.id).toBe(third.checkinId);
    });
  });
});
