/** @jest-environment node */
// careSession with the real practice engine and a real in-memory database: the weather a check-in
// is begun with is saved on its row, and a check-in picked up again replays to the same turn.

import { AiEngine } from '../../src/ai/AiEngine';
import {
  addLateWeather,
  beginCheckin,
  carryOnInPractice,
  kindOf,
  openCheckin,
  persistReply,
  persistTurn,
  resumeCheckin,
  saveAnswer,
  saveEmergency,
  takeBackAnswer,
  type ResumeOffer,
} from '../../src/chat/careSession';
import type { ChatRequest, ModelTurn } from '../../supabase/functions/_shared/careChat';
import { addMessage, finishCheckin, getCheckin, messagesFor, setDoctorFeedback, startCheckin, unfinishedFor } from '../../src/db/checkins';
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
import { member, suggestion } from '../db/fixtures';
import { createTestDb } from '../db/testDb';

// The engine under test is given its own `send`; the real client would load the Supabase library.
jest.mock('../../src/ai/careChatClient', () => ({ sendCareChat: jest.fn() }));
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
    const session = await beginCheckin(db, papa, new PracticeEngine(), 'practice', 'English', HOT);

    expect((await getCheckin(db, session.checkinId))?.weather).toEqual(HOT);
    expect(session.turn.message).toContain(weatherLine(HOT, 'English'));
    expect((await messagesFor(db, session.checkinId))[0].text).toBe(session.turn.message);
  });

  it('stores no weather, and opens as before, when it is given none', async () => {
    const session = await beginCheckin(db, papa, new PracticeEngine(), 'practice', 'English');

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

    const session = await beginCheckin(db, papa, engine, 'practice', 'English', HOT);

    expect(start.mock.calls[0][0].latestPrescription).toEqual({ visitDate: '2026-10-12', doctor: 'Dr Sharma', medicines: ['Paracetamol'] });
    const line = prescriptionLine({ visitDate: '2026-10-12', doctor: 'Dr Sharma' }, 'English');
    expect(session.turn.message).toContain(line);
    // The question an elderly reader must answer is the last thing they read.
    expect(session.turn.message.endsWith('What is troubling Papa today?')).toBe(true);
    expect((await messagesFor(db, session.checkinId))[0].text).toBe(session.turn.message);
  });

  it("tells the engine the family history of the person's blood relatives, by relation", async () => {
    await saveMember(db, member({ id: 'dadaji', name: 'Ram', relation: 'Dadaji', conditions: ['Sugar'] }));
    const son = { ...papa, parentIds: ['dadaji'] };
    await saveMember(db, son);
    const engine = new PracticeEngine();
    const start = jest.spyOn(engine, 'start');

    await beginCheckin(db, son, engine, 'practice', 'English');

    expect(start.mock.calls[0][0].familyHistory).toEqual(['diabetes (parent)']);
    expect(JSON.stringify(start.mock.calls[0][0].familyHistory)).not.toContain('Ram');
  });

  it("never tells the engine what the doctor said, even about the last check-in", async () => {
    const earlier = await startCheckin(db, 'papa', true);
    await finishCheckin(db, earlier, suggestion('red'));
    await setDoctorFeedback(db, earlier, { verdict: 'less', note: 'Doctor note: only gas' });
    const engine = new PracticeEngine();
    const start = jest.spyOn(engine, 'start');

    await beginCheckin(db, papa, engine, 'practice', 'English');

    expect(JSON.stringify(start.mock.calls[0][0])).not.toMatch(/only gas|less|verdict/);
  });

  it('passes nothing, and opens as before, when the person has no prescription', async () => {
    const engine = new PracticeEngine();
    const start = jest.spyOn(engine, 'start');

    const session = await beginCheckin(db, papa, engine, 'practice', 'English');

    expect(start.mock.calls[0][0].latestPrescription).toBeUndefined();
    expect(session.turn.message).not.toContain('prescription');
  });

  it('a resumed check-in is given the latest prescription too, and still ends on the same turn', async () => {
    const first = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, first, 'practice', 'English');
    let original: EngineTurn | undefined;
    for (const text of CALM.slice(0, 4)) original = await send(first, checkinId, text);
    await addPrescription(db, rx('2026-10-12', 'Dr Sharma'));
    const replayEngine = new PracticeEngine();
    const start = jest.spyOn(replayEngine, 'start');

    const resumed = await resumeCheckin(db, await offerFor(papa), replayEngine);

    expect(start.mock.calls[0][0].latestPrescription).toEqual({ visitDate: '2026-10-12', doctor: 'Dr Sharma', medicines: ['Paracetamol'] });
    expect(resumed.turn).toEqual(original);
    // What was said the first time is what stays on screen.
    expect(resumed.messages[0].text).not.toContain('prescription');
  });
});

describe('persistReply', () => {
  const reply: EngineTurn = { message: 'Any fever?', options: ['Yes', 'No'], answered: 1, expected: 8 };

  async function checkinWith(...roles: ('user' | 'assistant')[]) {
    const id = await startCheckin(db, papa.id, false);
    for (const role of roles) await addMessage(db, id, { role, text: `${role} says` });
    return id;
  }

  it("saves the reply when the last stored message is the person's", async () => {
    const id = await checkinWith('assistant', 'user');
    await expect(persistReply(db, id, reply)).resolves.toBe(true);
    expect((await messagesFor(db, id)).map((m) => m.role)).toEqual(['assistant', 'user', 'assistant']);
  });

  it('saves nothing when the last stored message is already a reply', async () => {
    const id = await checkinWith('assistant', 'user', 'assistant');
    await expect(persistReply(db, id, reply)).resolves.toBe(false);
    expect(await messagesFor(db, id)).toHaveLength(3);
  });

  it('does not end the check-in a second time', async () => {
    const id = await checkinWith('assistant', 'user', 'assistant');
    const closing: EngineTurn = {
      ...reply,
      result: { light: 'green', heading: 'Fine', reasons: [], doNow: [], watchFor: [], howToWatch: [], doctor: '', practice: false },
    };
    await expect(persistReply(db, id, closing)).resolves.toBe(false);
    expect((await getCheckin(db, id))?.endedAt).toBeNull();
  });

  it('saves nothing for a check-in with no messages', async () => {
    const id = await checkinWith();
    await expect(persistReply(db, id, reply)).resolves.toBe(false);
    expect(await messagesFor(db, id)).toHaveLength(0);
  });
});

describe('a check-in that has its result', () => {
  const green: EngineTurn = { message: 'Rest.', options: [], answered: 8, expected: 8, result: suggestion('green') };
  const red: EngineTurn = { message: 'Get help.', options: [], answered: 1, expected: 8, result: suggestion('red') };

  async function finishedWith(turn: EngineTurn) {
    const id = await startCheckin(db, papa.id, false);
    await addMessage(db, id, { role: 'user', text: 'cough' });
    await persistReply(db, id, turn);
    return id;
  }

  it('that is red takes nothing more: no reply, no answer, no other result', async () => {
    const id = await finishedWith(red);
    const before = await getCheckin(db, id);

    expect(await persistReply(db, id, green)).toBe(false);
    expect(await persistTurn(db, id, green)).toBe(false);
    expect(await saveAnswer(db, id, 'better now')).toBe(false);
    await saveEmergency(db, id, 'worse', red);

    expect(await getCheckin(db, id)).toEqual(before);
    expect(await messagesFor(db, id)).toHaveLength(2);
  });

  it('that is green still turns red, and a red is kept even when another reply came first', async () => {
    const id = await finishedWith(green);
    expect(await persistReply(db, id, red)).toBe(true);
    expect((await getCheckin(db, id))?.light).toBe('red');

    const open = await startCheckin(db, papa.id, false);
    await addMessage(db, open, { role: 'user', text: 'cough' });
    await addMessage(db, open, { role: 'assistant', text: 'How long?' });
    expect(await persistReply(db, open, red)).toBe(true);
    expect((await getCheckin(db, open))?.light).toBe('red');
  });

  it('that has been deleted makes saving an emergency fail loudly, so the screen can say so', async () => {
    await expect(saveEmergency(db, 'gone', 'worse', red)).rejects.toThrow();
  });

  describe('or replaced meanwhile is written again for a red, with what was said', () => {
    const said = [
      { role: 'assistant', text: 'What is wrong?' },
      { role: 'user', text: 'cough' },
    ] as const;
    const lost = { memberId: papa.id, practice: true, messages: [...said] };

    it('for an emergency in the person\'s words', async () => {
      await saveEmergency(db, 'gone', 'worse', red, lost);
      expect(await getCheckin(db, 'gone')).toMatchObject({ light: 'red', complaint: 'cough', practice: true, memberId: papa.id });
      expect((await messagesFor(db, 'gone')).map((m) => m.text)).toEqual(['What is wrong?', 'cough', 'worse', 'Get help.']);
    });

    it('for a red reply, and never for a calmer one', async () => {
      expect(await persistReply(db, 'calm', green, lost)).toBe(false);
      expect(await getCheckin(db, 'calm')).toBeNull();
      expect(await persistReply(db, 'gone', red, lost)).toBe(true);
      expect((await getCheckin(db, 'gone'))?.light).toBe('red');
    });

    it('but not for a person who is gone too', async () => {
      await expect(saveEmergency(db, 'gone', 'worse', red, { ...lost, memberId: 'nobody' })).rejects.toThrow();
      expect(await getCheckin(db, 'gone')).toBeNull();
    });
  });
});

describe('saveAnswer', () => {
  it('keeps the first words as the complaint, whatever is said later', async () => {
    const id = await startCheckin(db, papa.id, false);
    await saveAnswer(db, id, 'feeling low');
    await saveAnswer(db, id, 'since Monday');
    await persistTurn(db, id, { message: 'Q', options: [], answered: 0, expected: 8, complaint: 'since Monday' });
    expect((await getCheckin(db, id))?.complaint).toBe('feeling low');
  });
});

describe('carryOnInPractice', () => {
  async function smartWith(...said: string[]) {
    const id = await startCheckin(db, papa.id, false);
    for (const text of said) await addMessage(db, id, { role: 'user', text });
    return id;
  }

  it('gives the practice engine the first words, not answers to other questions', async () => {
    const from = await smartWith('feeling low', 'since Monday');
    const session = await carryOnInPractice(db, papa, from, new PracticeEngine(), 'English', null);
    expect(session.messages.map((m) => m.text).slice(1)).toEqual(['feeling low', questionBanks.English[0].message]);
    expect((await getCheckin(db, session.checkinId))?.practice).toBe(true);
  });

  it('ends red when anything said in the smart chat was an emergency', async () => {
    const from = await smartWith('feeling low', "now he can't breathe");
    const session = await carryOnInPractice(db, papa, from, new PracticeEngine(), 'English', null);
    expect(session.turn.result?.light).toBe('red');
    expect((await getCheckin(db, session.checkinId))?.light).toBe('red');
  });

  it('leaves no half check-in behind when it fails', async () => {
    const from = await smartWith('feeling low');
    const engine = new PracticeEngine();
    jest.spyOn(engine, 'reply').mockRejectedValue(new Error('boom'));
    await expect(carryOnInPractice(db, papa, from, engine, 'English', null)).rejects.toThrow('boom');
    expect((await unfinishedFor(db, papa.id))?.id).toBe(from);
  });
});

describe('addLateWeather', () => {
  it('counts the heat from then on and is stored, so a replay ends the same way', async () => {
    const engine = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, engine, 'practice', 'English');
    for (const text of CALM.slice(0, 3)) await send(engine, checkinId, text);
    await saveAnswer(db, checkinId, CALM[3]); // said, and not answered yet

    const hot = new PracticeEngine();
    expect(await addLateWeather(db, { member: papa, checkinId, startLanguage: 'English' }, hot, HOT)).toBe(true);
    expect((await getCheckin(db, checkinId))?.weather).toEqual(HOT);
    const turn = await hot.reply(CALM[3]);
    expect(turn.options).toEqual(questionBanks.English[3].options);
    await persistReply(db, checkinId, turn);
    let end = turn;
    for (const text of CALM.slice(4)) end = await send(hot, checkinId, text);
    expect(JSON.stringify(end.result)).toContain(heatTip('English'));
  });

  it("keeps a smart chat's opening line as the person has read it", async () => {
    const requests: ChatRequest[] = [];
    const make = () =>
      new AiEngine(async (req) => {
        requests.push(req);
        return { message: 'How long?', options: [], done: false };
      });
    const { checkinId, messages } = await beginCheckin(db, papa, make(), 'ai', 'English');
    await saveAnswer(db, checkinId, 'cough');
    const engine = make();

    expect(await addLateWeather(db, { member: papa, checkinId, startLanguage: 'English' }, engine, HOT)).toBe(true);
    expect(requests).toHaveLength(0); // bringing it in sends nothing
    await engine.reply('cough');

    expect(requests[0].weather).toMatchObject({ feelsLikeC: HOT.feelsLikeC });
    expect(JSON.stringify(requests[0])).not.toContain(weatherLine(HOT, 'English'));
    expect(messages).toHaveLength(1);
  });

  it('leaves alone a check-in that is over or has its weather already', async () => {
    const engine = new PracticeEngine();
    const begun = await beginCheckin(db, papa, engine, 'practice', 'English', HOT);
    const other: Weather = { ...HOT, tempC: 20, feelsLikeC: 20 };
    const late = (checkinId: string) =>
      addLateWeather(db, { member: papa, checkinId, startLanguage: 'English' }, new PracticeEngine(), other);
    expect(await late(begun.checkinId)).toBe(false);
    expect((await getCheckin(db, begun.checkinId))?.weather).toEqual(HOT);

    const red = await beginCheckin(db, papa, engine, 'practice', 'English');
    await send(engine, red.checkinId, "he can't breathe");
    expect(await late(red.checkinId)).toBe(false);
    expect(await getCheckin(db, red.checkinId)).toMatchObject({ light: 'red', weather: null });
  });
});

describe('takeBackAnswer', () => {
  it('scores what is left as if the answer had never been given, and keeps the dates and the weather', async () => {
    const engine = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, engine, 'practice', 'English', HOT);
    for (const text of CALM.slice(0, 4)) await send(engine, checkinId, text);
    await send(engine, checkinId, option(3, 2)); // "Severe", by mistake
    const before = await getCheckin(db, checkinId);

    const again = new PracticeEngine();
    const back = await takeBackAnswer(db, { member: papa, checkinId, startLanguage: 'English' }, again);

    expect(back?.turn.options).toEqual(questionBanks.English[3].options);
    expect(await getCheckin(db, back!.checkinId)).toEqual({ ...before, id: back!.checkinId });
    let end = back!.turn;
    for (const text of CALM.slice(4)) end = await send(again, back!.checkinId, text);
    expect(end.result?.light).toBe('green');
  });

  it('does nothing to a finished check-in or a smart one', async () => {
    const engine = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, engine, 'practice', 'English');
    await send(engine, checkinId, "he can't breathe");
    expect(await takeBackAnswer(db, { member: papa, checkinId, startLanguage: 'English' }, new PracticeEngine())).toBeNull();

    const smart = await startCheckin(db, papa.id, false);
    await addMessage(db, smart, { role: 'assistant', text: 'Hello' });
    await addMessage(db, smart, { role: 'user', text: 'cough' });
    await addMessage(db, smart, { role: 'assistant', text: 'How long?' });
    expect(await takeBackAnswer(db, { member: papa, checkinId: smart, startLanguage: 'English' }, new PracticeEngine())).toBeNull();
  });
});

describe('the names that must stay on the phone', () => {
  it("are given to the engine: everyone in the family, and every doctor on this person's prescriptions", async () => {
    await saveMember(db, member({ id: 'sunita', name: 'Sunita', relation: 'Mother' }));
    const rx = (visitDate: string, doctor: string) => ({ memberId: 'papa', visitDate, doctor, medicines: [], notes: '', photoPath: null });
    // An uncommon name on the older one, said without a title: only the list from the database can catch it.
    await addPrescription(db, rx('2026-08-01', 'Zubeida Qureshi'));
    await addPrescription(db, rx('2026-10-12', 'Dr Sharma'));
    const requests: ChatRequest[] = [];
    const engine = new AiEngine(async (req) => {
      requests.push(req);
      return { message: 'How long?', options: [], done: false };
    });
    const { checkinId } = await beginCheckin(db, papa, engine, 'ai', 'English');

    await send(engine, checkinId, 'सुनीता says papa coughs, Zubeida ne dekha tha, dr sharma too');

    expect(requests).toHaveLength(1);
    expect(JSON.stringify(requests)).not.toMatch(/sunita|सुनीता|zubeida|qureshi|sharma/i);
  });
});

describe('resumeCheckin', () => {
  it('passes the stored weather, so the replay ends on the same turn', async () => {
    const first = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, first, 'practice', 'English', HOT);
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

  // The rules or the person's details can change while a check-in is left open (an app update, an
  // edited age). The replay then ends somewhere else than the last thing on the screen.
  it('saves and shows a red the replay now reaches, instead of leaving the check-in open', async () => {
    const id = await startCheckin(db, papa.id, true);
    await addMessage(db, id, { role: 'assistant', text: 'What is troubling Papa today?' });
    // Stored by an older version that did not see the danger in it, and asked its next question.
    await addMessage(db, id, { role: 'user', text: "he can't breathe" });
    await addMessage(db, id, { role: 'assistant', text: questionBanks.English[0].message });
    await addMessage(db, id, { role: 'user', text: option(0, 0) });
    await addMessage(db, id, { role: 'assistant', text: questionBanks.English[1].message });

    const resumed = await resumeCheckin(db, await offerFor(papa), new PracticeEngine());

    expect(resumed.turn.result?.light).toBe('red');
    expect(resumed.messages.at(-1)).toEqual({ role: 'assistant', text: resumed.turn.message });
    const saved = await getCheckin(db, id);
    expect(saved?.light).toBe('red');
    expect(saved?.endedAt).not.toBeNull();
    expect((await messagesFor(db, id)).at(-1)?.text).toBe(resumed.turn.message);
  });

  it('shows and saves the question the engine is really on when the age was edited in between', async () => {
    const baby = member({ id: 'baby', name: 'Chhotu', age: 0 });
    await saveMember(db, baby);
    const first = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, baby, first, 'practice', 'English');
    await send(first, checkinId, 'fever');
    const before = await send(first, checkinId, 'No');
    const older = { ...baby, age: 2 };
    await saveMember(db, older);

    const resumed = await resumeCheckin(db, await offerFor(older), new PracticeEngine());

    expect(resumed.turn.message).not.toBe(before.message);
    expect(resumed.messages.at(-1)?.text).toBe(resumed.turn.message);
    expect((await messagesFor(db, checkinId)).at(-1)?.text).toBe(resumed.turn.message);
  });

  it('a check-in with no stored weather replays with none', async () => {
    const first = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, first, 'practice', 'English');
    let original: EngineTurn | undefined;
    for (const text of CALM.slice(0, 4)) original = await send(first, checkinId, text);

    const resumed = await resumeCheckin(db, await offerFor(papa), new PracticeEngine());

    expect(resumed.turn).toEqual(original);
  });
});

describe('openCheckin', () => {
  it('looks up the weather for a new check-in and stores it', async () => {
    const lookup = jest.fn(async () => HOT);

    const opening = await openCheckin(db, 'papa', () => new PracticeEngine(), 'practice', lookup);

    expect(lookup).toHaveBeenCalledTimes(1);
    if (opening.kind !== 'ready') throw new Error('expected a ready session');
    expect((await getCheckin(db, opening.session.checkinId))?.weather).toEqual(HOT);
  });

  it('does not look the weather up when a check-in is offered back', async () => {
    const first = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, first, 'practice', 'English', HOT);
    await send(first, checkinId, CALM[0]);
    const lookup = jest.fn(async () => null);

    const opening = await openCheckin(db, 'papa', () => new PracticeEngine(), 'practice', lookup);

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
      const opening = await openCheckin(db, 'papa', () => new PracticeEngine(), 'practice', weatherNow);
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

describe('openCheckin about someone who has died', () => {
  const open = (checkinId?: string) => {
    const makeEngine = jest.fn((): CareEngine => new PracticeEngine());
    return openCheckin(db, 'papa', makeEngine, 'practice', async () => HOT, checkinId);
  };
  const leave = async (id: string, startedAt: string, text: string) => {
    await startCheckin(db, 'papa', true, { newId: () => id, now: () => startedAt });
    await addMessage(db, id, { role: 'assistant', text: 'What is wrong?' });
    await addMessage(db, id, { role: 'user', text });
  };
  const count = async () => (await db.all('SELECT id FROM checkins', [])).length;

  beforeEach(async () => {
    await leave('older', '2026-10-01T10:00:00.000Z', 'back pain');
    await leave('newer', '2026-10-20T10:00:00.000Z', 'a cough');
    await saveMember(db, { ...papa, passedAway: true });
  });

  it('gives the one asked for, or else the one last left open, to be read only', async () => {
    expect(await open('older')).toMatchObject({ kind: 'read', session: { checkinId: 'older' } });
    expect(await open()).toMatchObject({ kind: 'read', session: { checkinId: 'newer' } });
    expect(await count()).toBe(2);
  });

  it('shows a finished one with its result', async () => {
    await finishCheckin(db, 'older', suggestion('green'));
    expect(await open('older')).toMatchObject({ kind: 'read', session: { turn: { result: { light: 'green' } } } });
  });

  it('begins nothing when there is nothing to read', async () => {
    await db.run('DELETE FROM checkins', []);
    expect(await open()).toEqual({ kind: 'missing' });
    expect(await count()).toBe(0);
  });
});

describe('smart (AI) check-ins', () => {
  const ask = (message: string, options: string[] = []): ModelTurn => ({ message, options, done: false });

  /** An AI engine whose model says `turns` in order (an Error is a failed send). */
  function aiEngine(...turns: (ModelTurn | Error)[]) {
    const queue = [...turns];
    const send = jest.fn(async (_req: ChatRequest): Promise<ModelTurn> => {
      const next = queue.shift();
      if (next === undefined) throw new Error('the test ran out of model turns');
      if (next instanceof Error) throw next;
      return next;
    });
    return { send, engine: new AiEngine(send) };
  }

  /** A smart check-in with the opening, the complaint and the first question saved. */
  async function leaveAiOpen() {
    const { engine } = aiEngine(ask('How long has it been?', ['A day', 'More']));
    const { checkinId } = await beginCheckin(db, papa, engine, 'ai', 'English');
    await send(engine, checkinId, 'I feel tired');
    return checkinId;
  }

  it('begins a check-in marked as not practice, with the kind on the session', async () => {
    const { engine } = aiEngine();

    const session = await beginCheckin(db, papa, engine, 'ai', 'English');

    expect(session).toMatchObject({ kind: 'ai', engine });
    expect((await getCheckin(db, session.checkinId))?.practice).toBe(false);
    expect(kindOf((await getCheckin(db, session.checkinId))!)).toBe('ai');
  });

  it('tells the engine the medicines on the latest prescription', async () => {
    await addPrescription(db, {
      memberId: 'papa',
      visitDate: '2026-10-12',
      doctor: 'Dr Sharma',
      medicines: ['Paracetamol', 'Cetirizine'],
      notes: '',
      photoPath: null,
    });
    const { engine, send: model } = aiEngine(ask('How long?'));
    const { checkinId } = await beginCheckin(db, papa, engine, 'ai', 'English');

    await send(engine, checkinId, 'I feel tired');

    expect(model.mock.calls[0][0].prescription).toEqual({
      visitDate: '2026-10-12',
      doctor: '', // the doctor's name stays on the phone
      medicines: ['Paracetamol', 'Cetirizine'],
    });
  });

  it('openCheckin starts a new check-in with the kind it is given', async () => {
    const { engine } = aiEngine();
    const makeEngine = jest.fn(() => engine);

    const opening = await openCheckin(db, 'papa', makeEngine, 'ai');

    expect(makeEngine).toHaveBeenCalledWith('ai');
    if (opening.kind !== 'ready') throw new Error('expected a ready session');
    expect(opening.session.kind).toBe('ai');
    expect((await getCheckin(db, opening.session.checkinId))?.practice).toBe(false);
  });

  it('offers an unfinished smart check-in back only while a new one would be smart too', async () => {
    const id = await leaveAiOpen();
    const makeEngine = jest.fn(() => new PracticeEngine());

    const opening = await openCheckin(db, 'papa', makeEngine, 'ai');

    expect(opening.kind).toBe('ask');
    if (opening.kind !== 'ask') return;
    expect(opening.offer.checkin).toMatchObject({ id, practice: false });
    expect(kindOf(opening.offer.checkin)).toBe('ai');
    expect(makeEngine).not.toHaveBeenCalled();
  });

  describe('when the smart chat is no longer chosen (switched off, signed out or no Supabase)', () => {
    it.each([
      ['with the last reply saved', undefined],
      ['with a last answer that never got its reply', 'A day'],
    ])('does not offer or resume an unfinished smart check-in %s; it opens a practice one and calls no AI', async (_name, trailing) => {
      const id = await leaveAiOpen();
      if (trailing !== undefined) await addMessage(db, id, { role: 'user', text: trailing });
      const before = await messagesFor(db, id);
      const { engine: smart, send: model } = aiEngine();
      const makeEngine = jest.fn((kind: 'practice' | 'ai') => (kind === 'ai' ? smart : new PracticeEngine()));

      const opening = await openCheckin(db, 'papa', makeEngine, 'practice');

      expect(opening.kind).toBe('ready');
      if (opening.kind !== 'ready') return;
      expect(opening.session.kind).toBe('practice');
      expect(opening.session.checkinId).not.toBe(id);
      expect(makeEngine).toHaveBeenCalledTimes(1);
      expect(makeEngine).toHaveBeenCalledWith('practice');
      expect(model).not.toHaveBeenCalled();
      expect((await getCheckin(db, opening.session.checkinId))?.practice).toBe(true);
      // The smart check-in is left exactly as it was, still unfinished, for History.
      expect(await getCheckin(db, id)).toMatchObject({ endedAt: null, practice: false });
      expect(await messagesFor(db, id)).toEqual(before);
    });

    it('still offers an unfinished practice check-in back, to be replayed with no network', async () => {
      const first = new PracticeEngine();
      const { checkinId } = await beginCheckin(db, papa, first, 'practice', 'English');
      await send(first, checkinId, CALM[0]);

      const opening = await openCheckin(db, 'papa', () => new PracticeEngine(), 'ai');

      expect(opening.kind).toBe('ask');
    });
  });

  it('replaces a smart check-in with nothing said, like a practice one', async () => {
    const { engine } = aiEngine();
    const first = await beginCheckin(db, papa, engine, 'ai', 'English');

    const opening = await openCheckin(db, 'papa', () => new PracticeEngine(), 'practice');

    if (opening.kind !== 'ready') throw new Error('expected a ready session');
    expect(await getCheckin(db, first.checkinId)).toBeNull();
    expect(opening.session.kind).toBe('practice');
    expect(opening.session.checkinId).not.toBe(first.checkinId);
  });

  describe('resumeCheckin', () => {
    it('carries on from what is stored with no network call', async () => {
      const id = await leaveAiOpen();
      const { engine: again, send: model } = aiEngine();

      const resumed = await resumeCheckin(db, await offerFor(papa), again);

      expect(model).not.toHaveBeenCalled();
      expect(resumed).toMatchObject({ kind: 'ai', checkinId: id });
      expect(resumed.turn).toMatchObject({ message: 'How long has it been?', options: ['A day', 'More'], answered: 0 });
      expect(resumed.unanswered).toBeUndefined();
      expect(resumed.messages.map((m) => m.role)).toEqual(['assistant', 'user', 'assistant']);
      expect(await messagesFor(db, id)).toHaveLength(3); // nothing saved twice
    });

    it('goes on to the next answer from there', async () => {
      await leaveAiOpen();
      const { engine: again, send: model } = aiEngine(ask('Any fever?', ['Yes', 'No']));
      const resumed = await resumeCheckin(db, await offerFor(papa), again);

      const turn = await send(again, resumed.checkinId, 'A day');

      expect(model).toHaveBeenCalledTimes(1);
      expect(model.mock.calls[0][0].transcript.map((m) => m.text).slice(-2)).toEqual(['How long has it been?', 'A day']);
      expect(turn.message).toBe('Any fever?');
    });

    it('answers a last answer that was saved without its reply, once, and saves the reply', async () => {
      const id = await leaveAiOpen();
      await addMessage(db, id, { role: 'user', text: 'A day' });
      const { engine: again, send: model } = aiEngine(ask('Any fever?', ['Yes', 'No']));

      const resumed = await resumeCheckin(db, await offerFor(papa), again);

      expect(model).toHaveBeenCalledTimes(1);
      const sent = model.mock.calls[0][0].transcript;
      expect(sent.at(-1)).toEqual({ role: 'user', text: 'A day' });
      // The resent answer is in what the model gets exactly once, not once from storage and again as the reply.
      expect(sent.filter((m) => m.role === 'user' && m.text === 'A day')).toHaveLength(1);
      expect(sent.map((m) => m.role)).toEqual(['assistant', 'user', 'assistant', 'user']);
      expect(resumed.turn.message).toBe('Any fever?');
      expect(resumed.unanswered).toBeUndefined();
      expect(resumed.messages.at(-1)).toEqual({ role: 'assistant', text: 'Any fever?' });
      expect((await messagesFor(db, id)).map((m) => m.text)).toEqual([
        expect.any(String),
        'I feel tired',
        'How long has it been?',
        'A day',
        'Any fever?',
      ]);
    });

    it('does not save a second reply when one landed while it was waiting for the model', async () => {
      const id = await leaveAiOpen();
      await addMessage(db, id, { role: 'user', text: 'A day' });
      let release: (turn: ModelTurn) => void = () => undefined;
      const slow = jest.fn((_req: ChatRequest) => new Promise<ModelTurn>((resolve) => (release = resolve)));
      const again = new AiEngine(slow);

      const pending = resumeCheckin(db, await offerFor(papa), again);
      for (let i = 0; i < 100 && slow.mock.calls.length === 0; i++) await new Promise((r) => setTimeout(r, 0));
      expect(slow).toHaveBeenCalledTimes(1);
      // The reply from the earlier, slower call lands first.
      await persistTurn(db, id, { message: 'Landed first', options: [], answered: 2, expected: 8 });
      release(ask('Landed second'));
      const resumed = await pending;

      expect((await messagesFor(db, id)).map((m) => [m.role, m.text])).toEqual([
        ['assistant', expect.any(String)],
        ['user', 'I feel tired'],
        ['assistant', 'How long has it been?'],
        ['user', 'A day'],
        ['assistant', 'Landed first'],
      ]);
      expect(resumed.messages.at(-1)).toEqual({ role: 'assistant', text: 'Landed first' });
      expect(resumed.turn.message).toBe('Landed first');
      expect(resumed.unanswered).toBeUndefined();
    });

    it('offline, opens on the answer with it still unanswered and saves nothing more', async () => {
      const id = await leaveAiOpen();
      await addMessage(db, id, { role: 'user', text: 'A day' });
      const { engine: again } = aiEngine(new Error('offline'));

      const resumed = await resumeCheckin(db, await offerFor(papa), again);

      expect(resumed.unanswered).toBe('A day');
      expect(resumed.turn.message).toBe('How long has it been?');
      expect(resumed.messages.at(-1)).toEqual({ role: 'user', text: 'A day' });
      expect(await messagesFor(db, id)).toHaveLength(4);
    });

    it('keeps the complaint when the unanswered last words are the complaint itself', async () => {
      const { engine } = aiEngine();
      const { checkinId } = await beginCheckin(db, papa, engine, 'ai', 'English');
      await addMessage(db, checkinId, { role: 'user', text: 'I feel tired' });
      const { engine: again } = aiEngine(ask('How long?'));

      const resumed = await resumeCheckin(db, await offerFor(papa), again);

      expect(resumed.turn.complaint).toBe('I feel tired');
      expect((await getCheckin(db, checkinId))?.complaint).toBe('I feel tired');
    });
  });

  it('a practice check-in is still resumed by replay, through the same function', async () => {
    const first = new PracticeEngine();
    const { checkinId } = await beginCheckin(db, papa, first, 'practice', 'English');
    const original = await send(first, checkinId, CALM[0]);
    const replay = new PracticeEngine();
    const reply = jest.spyOn(replay, 'reply');

    const resumed = await resumeCheckin(db, await offerFor(papa), replay);

    expect((replay as CareEngine).resume).toBeUndefined();
    expect(reply).toHaveBeenCalledWith(CALM[0]);
    expect(resumed).toMatchObject({ kind: 'practice' });
    expect(resumed.turn).toEqual(original);
  });
});
