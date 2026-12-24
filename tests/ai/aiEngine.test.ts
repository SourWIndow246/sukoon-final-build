import * as fs from 'fs';
import * as path from 'path';

import type { ChatRequest, ModelTurn } from '../../supabase/functions/_shared/careChat';
import { CONTINUE_LINE, MAX_CHARS, MAX_MESSAGES, MIN_ANSWERS } from '../../supabase/functions/_shared/careChat';
import { AI_EXPECTED, AiEngine, toProfile } from '../../src/ai/AiEngine';
import { AI_BANNER, AI_RESULT_TAG } from '../../src/ai/aiCopy';
import { closingMessage, emergencyResult, openingMessage, practiceResult } from '../../src/domain/careCopy';
import type { TriageSuggestion } from '../../src/domain/types';
import type { CareContext } from '../../src/engine/CareEngine';
import { member } from '../db/fixtures';
import { URGENT_PROBES } from '../domain/urgentProbes';

const NOW = new Date(2026, 10, 1, 12, 0, 0);
const asha = member({
  id: 'asha',
  name: 'Asha Verma',
  relation: 'Mother',
  age: 61,
  gender: 'Female',
  conditions: ['diabetes'],
  allergies: ['penicillin'],
  medicines: ['metformin'],
  familyFlags: ['heart disease'],
});

function ctx(over: Partial<CareContext> = {}): CareContext {
  return { member: asha, now: NOW, lang: 'English', ...over };
}

const ask = (message: string, options: string[] = []): ModelTurn => ({ message, options, done: false });
const RESULT: Omit<TriageSuggestion, 'practice'> = {
  light: 'yellow',
  heading: 'See a doctor soon',
  reasons: ['Fever for three days'],
  doNow: ['Rest', 'Drink fluids'],
  watchFor: ['Fever above 103 F'],
  howToWatch: ['Check temperature twice a day'],
  doctor: 'See a doctor within a day or two.',
};
const finish = (over: Partial<typeof RESULT> = {}): ModelTurn => ({
  message: 'Thank you, here is what I suggest.',
  options: [],
  done: true,
  result: { ...RESULT, ...over },
});

/** An engine whose model says `turns` in order (an Error is a failed send); `send` is the spy. */
function setup(turns: (ModelTurn | Error)[]) {
  const queue = [...turns];
  const send = jest.fn(async (_req: ChatRequest): Promise<ModelTurn> => {
    const next = queue.shift();
    if (next === undefined) throw new Error('the test ran out of model turns');
    if (next instanceof Error) throw next;
    return next;
  });
  return { send, engine: new AiEngine(send) };
}

/** What the opening line becomes on its way to the AI: the name is swapped for the relation. */
const nameless = (text: string) => text.replaceAll('Asha Verma', 'Mother');
const sentTexts = (req: ChatRequest) => req.transcript.map((m) => `${m.role}:${m.text}`);

describe('copy', () => {
  it('has the AI labels', () => {
    expect(AI_RESULT_TAG).toBe('AI suggestion — not a medical assessment');
    expect(AI_BANNER).toBe('Smart chat by AI — not a doctor');
    expect(AI_EXPECTED).toBe(8);
  });
});

describe('toProfile', () => {
  it('maps the member by relation, never the name', () => {
    const profile = toProfile(asha);
    expect(profile).toEqual({
      relation: 'Mother',
      age: 61,
      gender: 'Female',
      kind: 'Adult',
      conditions: ['diabetes'],
      allergies: ['penicillin'],
      medicines: ['metformin'],
      familyFlags: ['heart disease'],
    });
    expect(JSON.stringify(profile)).not.toContain('Asha');
  });
});

describe('start', () => {
  it('is the opening line with the weather and prescription, no options, and no network', async () => {
    const weather = { tempC: 41, feelsLikeC: 44, humidity: 20, at: '2026-11-01T08:00:00.000Z' };
    const latestPrescription = { visitDate: '2026-10-20', doctor: 'Dr Rao' };
    const { engine, send } = setup([]);
    const turn = await engine.start(ctx({ weather, latestPrescription }));
    expect(turn).toEqual({
      message: openingMessage(asha.name, undefined, NOW, 'English', weather, latestPrescription),
      options: [],
      answered: 0,
      expected: AI_EXPECTED,
    });
    expect(send).not.toHaveBeenCalled();
  });
});

describe('the first reply (the complaint)', () => {
  it('returns the complaint, the model message and options, and sends opening + complaint without a name', async () => {
    const weather = { tempC: 30, feelsLikeC: 33, humidity: 70, at: '2026-11-01T08:00:00.000Z' };
    const { engine, send } = setup([ask('Since when?', ['Today', 'Yesterday'])]);
    const opening = await engine.start(
      ctx({
        weather,
        latestPrescription: { visitDate: '2026-10-20', doctor: 'Dr Rao', medicines: ['paracetamol'] },
        lastCheckin: { endedAt: '2026-10-30T09:00:00.000Z', light: 'green', complaint: 'cough' },
      }),
    );
    const turn = await engine.reply('  I have a fever  ');
    expect(turn).toEqual({
      message: 'Since when?',
      options: ['Today', 'Yesterday'],
      answered: 0,
      expected: AI_EXPECTED,
      complaint: 'I have a fever',
    });
    const req = send.mock.calls[0][0];
    expect(req.transcript).toEqual([
      { role: 'assistant', text: nameless(opening.message).replace('Dr Rao', 'doctor') },
      { role: 'user', text: 'I have a fever' },
    ]);
    expect(req.lang).toBe('English');
    expect(req.profile).toEqual(toProfile(asha));
    expect(req.weather).toEqual({ tempC: 30, feelsLikeC: 33, humidity: 70 });
    expect(req.prescription).toEqual({ visitDate: '2026-10-20', doctor: '', medicines: ['paracetamol'] });
    expect(JSON.stringify(req)).not.toContain('Rao');
    expect(req.lastCheckin).toEqual({ complaint: 'cough', light: 'green', endedAt: '2026-10-30T09:00:00.000Z' });
    expect(JSON.stringify(req)).not.toContain('Asha');
  });

  it("adds the bloodline's history to the member's own family flags, by relation", async () => {
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx({ familyHistory: ['diabetes (Dadaji, sibling)'] }));
    await engine.reply('headache');
    expect(send.mock.calls[0][0].profile.familyFlags).toEqual(['heart disease', 'diabetes (Dadaji, sibling)']);
  });

  it('leaves out weather, prescription and last check-in when there are none', async () => {
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx());
    await engine.reply('headache');
    const req = send.mock.calls[0][0];
    expect(req.weather).toBeUndefined();
    expect(req.prescription).toBeUndefined();
    expect(req.lastCheckin).toBeUndefined();
  });

  it('sends no medicines for a prescription that carries none', async () => {
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx({ latestPrescription: { visitDate: '2026-10-20', doctor: 'Dr Rao' } }));
    await engine.reply('headache');
    expect(send.mock.calls[0][0].prescription).toEqual({ visitDate: '2026-10-20', doctor: '', medicines: [] });
  });

  it('sends the language of the reply', async () => {
    const { engine, send } = setup([ask('Kab se?')]);
    await engine.start(ctx());
    await engine.reply('mujhe bukhar hai');
    expect(send.mock.calls[0][0].lang).toBe('Hinglish');
  });
});

describe('answers', () => {
  it('counts answered after the complaint and sends the whole transcript each time', async () => {
    const { engine, send } = setup([ask('Q1', ['a', 'b']), ask('Q2'), ask('Q3')]);
    const opening = await engine.start(ctx());
    await engine.reply('fever');
    const second = await engine.reply('a');
    expect(second).toEqual({ message: 'Q2', options: [], answered: 1, expected: AI_EXPECTED });
    const third = await engine.reply('two days');
    expect(third.answered).toBe(2);
    expect(third.complaint).toBeUndefined();
    expect(sentTexts(send.mock.calls[2][0])).toEqual([
      `assistant:${nameless(opening.message)}`,
      'user:fever',
      'assistant:Q1',
      'user:a',
      'assistant:Q2',
      'user:two days',
    ]);
  });

  it('ignores a blank reply without sending', async () => {
    const { engine, send } = setup([ask('Q1')]);
    const opening = await engine.start(ctx());
    expect(await engine.reply('   ')).toEqual(opening);
    expect(send).not.toHaveBeenCalled();
  });

  it('clips a very long reply to what the server accepts', async () => {
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx());
    await engine.reply('x'.repeat(MAX_CHARS + 500));
    expect(send.mock.calls[0][0].transcript[1].text).toHaveLength(MAX_CHARS);
  });
});

describe('what fits in one request', () => {
  it('sends every message at 1,500 characters or less, also from a resumed long message', async () => {
    const { engine, send } = setup([ask('Q2')]);
    await engine.resume(ctx(), [
      { role: 'assistant', text: 'Hello', options: [] },
      { role: 'user', text: 'y'.repeat(2000), options: [] },
      { role: 'assistant', text: 'z'.repeat(1800), options: [] },
    ]);
    await engine.reply('w'.repeat(1700));
    const sent = send.mock.calls[0][0].transcript;
    expect(sent).toHaveLength(4);
    for (const m of sent) expect(m.text.length).toBeLessThanOrEqual(MAX_CHARS);
  });

  it('clips after the name swap, so a swap that lengthens the text is still clipped', async () => {
    const short = member({ id: 'al', name: 'Al', relation: 'Grandmother-in-law' });
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx({ member: short }));
    await engine.reply('Al '.repeat(500).trim());
    const text = send.mock.calls[0][0].transcript[1].text;
    expect(text).toHaveLength(MAX_CHARS);
    expect(text.startsWith('Grandmother-in-law Grandmother-in-law')).toBe(true);
  });

  it('sends only the newest 40 messages', async () => {
    const stored = Array.from({ length: 45 }, (_, i) => ({
      role: i % 2 === 0 ? ('assistant' as const) : ('user' as const),
      text: `m${i}`,
      options: [] as string[],
    }));
    const { engine, send } = setup([ask('Next')]);
    await engine.resume(ctx(), stored.slice(0, 45)); // ends on an assistant message (index 44)
    await engine.reply('latest');
    const sent = send.mock.calls[0][0].transcript;
    expect(sent).toHaveLength(MAX_MESSAGES);
    expect(sent[0].text).toBe('m6');
    expect(sent[MAX_MESSAGES - 1]).toEqual({ role: 'user', text: 'latest' });
  });

  it('keeps the stored transcript whole for the next send', async () => {
    const { engine, send } = setup([ask('Q1'), ask('Q2')]);
    await engine.start(ctx());
    await engine.reply('x'.repeat(2000));
    await engine.reply('b');
    expect(send.mock.calls[1][0].transcript[1].text).toHaveLength(MAX_CHARS);
  });
});

describe('the name stays on the phone', () => {
  it('does not use regex lookbehind or Unicode property escapes, which Hermes may lack', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/ai/AiEngine.ts'), 'utf8');
    expect(source).not.toContain('(?<');
    expect(source).not.toContain('\\p{');
  });

  it('swaps a Devanagari name, with a respectful ending joined on too', async () => {
    const devi = member({ id: 'devi', name: 'आशा देवी', relation: 'Mother' });
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx({ member: devi }));
    await engine.reply('आशा को बुखार है, आशाजी भी हैं, आशावादी, देवी।');
    expect(sentTexts(send.mock.calls[0][0])[1]).toBe('user:Mother को बुखार है, Mother भी हैं, आशावादी, Mother।');
  });

  it('keeps a word that only starts or ends with the name, and an accented neighbour', async () => {
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx());
    await engine.reply('Ashanti, Basha, Ashaé and Asha-ji are all different');
    expect(sentTexts(send.mock.calls[0][0])[1]).toBe('user:Ashanti, Basha, Ashaé and Mother-ji are all different');
  });

  it('swaps a name at the start, the end and twice in a row', async () => {
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx());
    await engine.reply('Asha Asha Verma');
    expect(sentTexts(send.mock.calls[0][0])[1]).toBe('user:Mother Mother');
  });

  it('is swapped for the relation in everything sent, whole or in part, in any case', async () => {
    const { engine, send } = setup([ask('Q1'), ask('Q2')]);
    await engine.start(ctx({ lastCheckin: { endedAt: '2026-10-30T09:00:00.000Z', light: 'green', complaint: 'Asha had a cough' } }));
    await engine.reply('asha ji has a fever, Verma madam says so');
    await engine.reply('Ashanti is her neighbour');
    const sent = JSON.stringify(send.mock.calls.map(([req]) => req));
    expect(sent).not.toMatch(/asha verma|asha ji|verma/i);
    expect(sentTexts(send.mock.calls[0][0])[1]).toBe('user:Mother ji has a fever, Mother madam says so');
    expect(send.mock.calls[0][0].lastCheckin?.complaint).toBe('Mother had a cough');
    expect(sentTexts(send.mock.calls[1][0]).at(-1)).toBe('user:Ashanti is her neighbour');
  });

  it('takes out every relative in any script, and names in the profile lists', async () => {
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(
      ctx({
        member: { ...asha, conditions: ["knee pain after Vikram's wedding"], familyFlags: ['diabetes from Vikram Verma'] },
        people: [{ name: 'Vikram Verma', relation: 'Husband' }, { name: 'रोहन', relation: 'Son' }],
        lastCheckin: { endedAt: '2026-10-30T09:00:00.000Z', light: 'green', complaint: 'Rohan and Asha had a cough' },
      }),
    );
    await engine.reply('आशा को बुखार है, Vikramji aur Rohan ko bhi, call 9876543210');
    const req = send.mock.calls[0][0];
    expect(JSON.stringify(req)).not.toMatch(/asha|vikram|rohan|verma|आशा|रोहन|9876543210/i);
    expect(req.transcript[1].text).toBe('Mother को बुखार है, Husband aur Son ko bhi, call (phone number)');
    expect(req.profile.conditions).toEqual(["knee pain after Husband's wedding"]);
    expect(req.lastCheckin?.complaint).toBe('Son and Mother had a cough');
  });

  it("takes out every doctor on this person's prescriptions, also from a chat carried on after a newer one", async () => {
    const { engine, send } = setup([ask('Q1')]);
    const old = openingMessage(asha.name, undefined, NOW, 'English', undefined, { visitDate: '2026-09-01', doctor: 'Dr. Rao' });
    await engine.resume(
      ctx({
        latestPrescription: { visitDate: '2026-10-20', doctor: 'Dr Iqbal', medicines: ['paracetamol'] },
        doctors: ['Dr Iqbal', 'Dr. Rao'],
        lastCheckin: { endedAt: '2026-10-30T09:00:00.000Z', light: 'green', complaint: 'dr rao said cough' },
      }),
      [{ role: 'assistant', text: old, options: [] }],
    );
    await engine.reply('Rao and iqbal both saw her');
    const req = send.mock.calls[0][0];
    expect(JSON.stringify(req)).not.toMatch(/rao|iqbal/i);
    expect(req.lastCheckin?.complaint).toBe('doctor said cough');
  });

  it('keeps the saved conversation as the person saw it', async () => {
    const { engine } = setup([ask('Q1')]);
    const opening = await engine.start(ctx());
    expect(opening.message).toContain('Asha Verma');
    const turn = await engine.reply('Asha has a fever');
    expect(turn.complaint).toBe('Asha has a fever');
  });

  it('does nothing for a name that is empty or has a special character', async () => {
    const odd = member({ id: 'x', name: 'A.+*', relation: 'Aunt $1' });
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx({ member: odd }));
    await engine.reply('A.+* is unwell, and AAAA is not her name');
    expect(sentTexts(send.mock.calls[0][0]).at(-1)).toBe('user:Aunt $1 is unwell, and AAAA is not her name');
  });
});

describe('the name stays on the phone: edge cases', () => {
  it('leaves the text alone for a one-letter name, so every standalone letter is not garbled', async () => {
    const one = member({ id: 'a', name: 'A', relation: 'Mother' });
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx({ member: one }));
    await engine.reply('a fever, A cough and a headache');
    expect(sentTexts(send.mock.calls[0][0]).at(-1)).toBe('user:a fever, A cough and a headache');
  });

  it('still swaps a two-word name made of one-letter words as a whole, and no single letter', async () => {
    const initials = member({ id: 'ab', name: 'A B', relation: 'Mother' });
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx({ member: initials }));
    await engine.reply('A B has a fever, a cough and B');
    expect(sentTexts(send.mock.calls[0][0]).at(-1)).toBe('user:Mother has a fever, a cough and B');
  });

  describe('a relation that contains the name', () => {
    const sunita = member({ id: 'sunita', name: 'Sunita Rao', relation: 'Sunita (wife)' });

    it('is scrubbed in the profile that is sent', async () => {
      const { engine, send } = setup([ask('Q1')]);
      await engine.start(ctx({ member: sunita }));
      await engine.reply('fever since morning');
      expect(send.mock.calls[0][0].profile.relation).toBe('family member (wife)');
    });

    it('is not used as a replacement that would put the name back', async () => {
      const { engine, send } = setup([ask('Q1')]);
      await engine.start(ctx({ member: sunita, lastCheckin: { endedAt: '2026-10-30T09:00:00.000Z', light: 'green', complaint: 'Sunita had a cough' } }));
      await engine.reply('Sunita has a fever and Rao ji is worried');
      const req = send.mock.calls[0][0];
      expect(sentTexts(req).at(-1)).toBe('user:family member (wife) has a fever and family member (wife) ji is worried');
      expect(req.lastCheckin?.complaint).toBe('family member (wife) had a cough');
      expect(JSON.stringify(req)).not.toMatch(/sunita|rao/i);
    });

    it('becomes a plain "family member" when the relation is only the name', async () => {
      const same = member({ id: 'same', name: 'Sunita', relation: 'Sunita' });
      const { engine, send } = setup([ask('Q1')]);
      await engine.start(ctx({ member: same }));
      await engine.reply('Sunita has a fever');
      const req = send.mock.calls[0][0];
      expect(req.profile.relation).toBe('family member');
      expect(sentTexts(req).at(-1)).toBe('user:family member has a fever');
    });
  });

  it('sends the relation unchanged when it has no name in it', async () => {
    const { engine, send } = setup([ask('Q1')]);
    await engine.start(ctx());
    await engine.reply('fever');
    expect(send.mock.calls[0][0].profile.relation).toBe('Mother');
  });
});

describe('the urgent backstop', () => {
  it.each(['I cannot breathe', 'saans nahi aa rahi', 'I want to die'])(
    'backstop %j: red at once, send never called',
    async (complaint) => {
      const { engine, send } = setup([]);
      await engine.start(ctx());
      const turn = await engine.reply(complaint);
      expect(send).not.toHaveBeenCalled();
      expect(turn.complaint).toBe(complaint);
      expect(turn.answered).toBe(0);
      expect(turn.expected).toBe(AI_EXPECTED);
      expect(turn.options).toEqual([]);
      expect(turn.result?.light).toBe('red');
    },
  );

  it('gives the emergency result, with the Tele-MANAS line for self-harm words only', async () => {
    const harm = setup([]);
    await harm.engine.start(ctx());
    const harmTurn = await harm.engine.reply('I want to die');
    expect(harmTurn.result).toEqual({ ...emergencyResult('English', true), practice: false });
    expect(harmTurn.result?.doNow[0]).toContain('Tele-MANAS');
    expect(harmTurn.message).toBe(closingMessage('red', 'English'));

    const plain = setup([]);
    await plain.engine.start(ctx());
    expect((await plain.engine.reply('I cannot breathe')).result).toEqual({ ...emergencyResult('English', false), practice: false });
  });

  it('uses the age: no milk since morning is an emergency for a baby, not for an adult', async () => {
    const baby = setup([]);
    await baby.engine.start(ctx({ member: { ...asha, age: 0 } }));
    expect((await baby.engine.reply('not taking milk since morning')).result?.light).toBe('red');
    expect(baby.send).not.toHaveBeenCalled();

    const adult = setup([ask('Q1')]);
    await adult.engine.start(ctx());
    expect((await adult.engine.reply('not taking milk since morning')).result).toBeUndefined();
  });

  it('answers in the language of the reply', async () => {
    const { engine } = setup([]);
    await engine.start(ctx());
    const turn = await engine.reply('saans nahi aa rahi');
    expect(turn.result).toEqual({ ...emergencyResult('Hinglish', false), practice: false });
  });

  it('catches an urgent answer mid-chat without sending it, counting only the answers before it', async () => {
    const { engine, send } = setup([ask('Q1'), ask('Q2')]);
    await engine.start(ctx());
    await engine.reply('fever');
    await engine.reply('two days');
    const turn = await engine.reply('now he has chest pain and cannot breathe');
    expect(send).toHaveBeenCalledTimes(2);
    expect(turn.result?.light).toBe('red');
    expect(turn.answered).toBe(1);
    expect(turn.complaint).toBeUndefined();
  });

  it('stays finished after a backstop result', async () => {
    const { engine, send } = setup([ask('never')]);
    await engine.start(ctx());
    const red = await engine.reply('I cannot breathe');
    expect(await engine.reply('actually I am fine')).toBe(red);
    expect(send).not.toHaveBeenCalled();
  });

  it('catches the shared urgent probes', async () => {
    for (const probe of URGENT_PROBES) {
      const { engine, send } = setup([]);
      await engine.start(ctx());
      const turn = await engine.reply(probe.text);
      expect(turn.result?.light).toBe('red');
      expect(send).not.toHaveBeenCalled();
    }
  });
});

describe('a result', () => {
  /** Runs a chat of a complaint and four answers; the last send returns `final`. */
  async function toResult(final: ModelTurn) {
    const t = setup([ask('Q1'), ask('Q2'), ask('Q3'), ask('Q4'), final]);
    await t.engine.start(ctx());
    await t.engine.reply('fever');
    for (const answer of ['a', 'b', 'c']) await t.engine.reply(answer);
    const turn = await t.engine.reply('d');
    return { ...t, turn };
  }

  it('becomes a TriageSuggestion with practice: false, answered = replies after the complaint', async () => {
    const { turn } = await toResult(finish());
    expect(turn.answered).toBe(4);
    expect(turn.message).toBe('Thank you, here is what I suggest.');
    expect(turn.options).toEqual([]);
    expect(turn.result).toEqual({ ...RESULT, practice: false });
  });

  it('returns the same final turn on later replies, without sending', async () => {
    const { engine, send, turn } = await toResult(finish());
    const calls = send.mock.calls.length;
    expect(await engine.reply('thanks')).toBe(turn);
    expect(send).toHaveBeenCalledTimes(calls);
  });

  it.each(['yellow', 'green'] as const)('fills an empty doNow on %s from the app copy', async (light) => {
    const { turn } = await toResult(finish({ light, doNow: [] }));
    expect(turn.result?.doNow).toEqual(practiceResult(light, 'English', asha).doNow);
    expect(turn.result?.doNow.length).toBeGreaterThan(0);
  });

  it('leaves other empty lists empty on yellow', async () => {
    const { turn } = await toResult(finish({ reasons: [], watchFor: [], howToWatch: [], doctor: '' }));
    expect(turn.result).toMatchObject({ reasons: [], watchFor: [], howToWatch: [], doctor: '' });
  });

  it('puts the 112 line first on a red whose steps do not start with a call for help', async () => {
    const { turn } = await toResult(finish({ light: 'red', doNow: ['Keep her sitting up', 'Go to the hospital'] }));
    expect(turn.result?.doNow).toEqual([
      emergencyResult('English').doNow[0],
      'Keep her sitting up',
      'Go to the hospital',
    ]);
  });

  it.each(['Call 112 now', 'Dial 108 for an ambulance', '११२ पर कॉल करें'])('does not repeat it after %j', async (line) => {
    const { turn } = await toResult(finish({ light: 'red', doNow: [line, 'Keep her sitting up'] }));
    expect(turn.result?.doNow).toEqual([line, 'Keep her sitting up']);
  });

  it('fills an empty red heading, doNow and doctor from the emergency copy', async () => {
    const { turn } = await toResult(finish({ light: 'red', heading: '  ', doNow: [], doctor: '' }));
    const emergency = emergencyResult('English');
    expect(turn.result).toMatchObject({
      light: 'red',
      heading: emergency.heading,
      doNow: emergency.doNow,
      doctor: emergency.doctor,
      practice: false,
    });
  });

  it('keeps a full red result as the model wrote it', async () => {
    const doNow = ['Call 112 now', ...RESULT.doNow];
    const { turn } = await toResult(finish({ light: 'red', doNow }));
    expect(turn.result).toEqual({ ...RESULT, light: 'red', doNow, practice: false });
  });

  it('allows a red result before the fourth answer', async () => {
    const { engine } = setup([finish({ light: 'red' })]);
    await engine.start(ctx());
    const turn = await engine.reply('fever');
    expect(turn.result?.light).toBe('red');
    expect(turn.answered).toBe(0);
  });

  it('does not end the check-in on a green or yellow result before four answers', async () => {
    const { engine } = setup([finish(), ask('Q2')]);
    await engine.start(ctx());
    const held = await engine.reply('fever');
    expect(held.result).toBeUndefined();
    expect(held.message).toBe(CONTINUE_LINE.English);
    expect(held.options).toEqual([]);
    const next = await engine.reply('two days');
    expect(next).toMatchObject({ message: 'Q2', answered: 1 });
  });

  it('copes with odd fields: bad options, a result of the wrong shape', async () => {
    const odd = {
      message: 'Hello',
      options: ['ok', 3, '', null, 'a', 'b', 'c', 'd'],
      done: true,
      result: 'nope',
    } as unknown as ModelTurn;
    const { engine } = setup([odd]);
    await engine.start(ctx());
    const turn = await engine.reply('fever');
    expect(turn.options).toEqual(['ok', 'a', 'b', 'c']);
    expect(turn.result).toBeUndefined();
  });

  it('closes with the app wording when a result arrives with an empty message', async () => {
    const t = setup([ask('Q1'), ask('Q2'), ask('Q3'), ask('Q4'), { ...finish(), message: '  ' }]);
    await t.engine.start(ctx());
    await t.engine.reply('fever');
    for (const answer of ['a', 'b', 'c']) await t.engine.reply(answer);
    const turn = await t.engine.reply('d');
    expect(turn.result?.light).toBe('yellow');
    expect(turn.message).toBe(closingMessage('yellow', 'English'));
  });

  it('closes a red result with an empty message in the red wording', async () => {
    const { engine } = setup([{ ...finish({ light: 'red' }), message: '' }]);
    await engine.start(ctx());
    const turn = await engine.reply('fever');
    expect(turn.message).toBe(closingMessage('red', 'English'));
  });

  it('rejects a turn with no message', async () => {
    const { engine } = setup([{ options: [], done: false } as unknown as ModelTurn]);
    await engine.start(ctx());
    await expect(engine.reply('fever')).rejects.toThrow(Error);
  });
});

describe('a non-done turn after the minimum answers', () => {
  it('just continues', async () => {
    const { engine } = setup(Array.from({ length: MIN_ANSWERS + 2 }, (_, i) => ask(`Q${i + 1}`)));
    await engine.start(ctx());
    let turn = await engine.reply('fever');
    for (let i = 0; i < MIN_ANSWERS + 1; i++) turn = await engine.reply(`answer ${i}`);
    expect(turn.result).toBeUndefined();
    expect(turn.message).toBe(`Q${MIN_ANSWERS + 2}`);
    expect(turn.answered).toBe(MIN_ANSWERS + 1);
  });
});

describe('a reply that arrives too late', () => {
  /** An engine whose first send waits until the test lets it answer. */
  function slowFirst(...later: ModelTurn[]) {
    let release: (turn: ModelTurn) => void = () => undefined;
    const queue = [...later];
    const send = jest.fn((_req: ChatRequest): Promise<ModelTurn> => {
      if (send.mock.calls.length === 1) return new Promise((resolve) => (release = resolve));
      return Promise.resolve(queue.shift() as ModelTurn);
    });
    return { engine: new AiEngine(send), release: (turn: ModelTurn) => release(turn) };
  }

  it('does not undo a red that came first', async () => {
    const { engine, release } = slowFirst();
    await engine.start(ctx());
    const slow = engine.reply('feeling low');
    const red = await engine.reply("she can't breathe");
    expect(red.result?.light).toBe('red');

    release(finish({ light: 'green' }));

    expect(await slow).toBe(red);
    expect(await engine.reply('and now?')).toBe(red);
  });

  it('is dropped when a newer reply has already been worked out', async () => {
    const { engine, release } = slowFirst(ask('Q2'), ask('Q3'));
    await engine.start(ctx());
    const slow = engine.reply('feeling low');
    const newer = await engine.reply('and a cough');

    release(ask('too late'));

    expect(await slow).toBe(newer);
    expect((await engine.reply('no')).message).toBe('Q3');
  });
});

describe('a failed send', () => {
  it('rejects and leaves the state alone, so a retry sends the same request', async () => {
    const { engine, send } = setup([new Error('offline'), ask('Q1')]);
    const opening = await engine.start(ctx());
    await expect(engine.reply('fever')).rejects.toThrow('offline');
    const turn = await engine.reply('fever');
    expect(turn.complaint).toBe('fever');
    expect(send.mock.calls[1][0]).toEqual(send.mock.calls[0][0]);
    expect(sentTexts(send.mock.calls[1][0])).toEqual([`assistant:${nameless(opening.message)}`, 'user:fever']);
  });

  it('keeps the transcript unchanged when a later answer fails', async () => {
    const { engine, send } = setup([ask('Q1'), new Error('timeout'), ask('Q2')]);
    await engine.start(ctx());
    await engine.reply('fever');
    await expect(engine.reply('a')).rejects.toThrow('timeout');
    const turn = await engine.reply('a');
    expect(turn).toMatchObject({ message: 'Q2', answered: 1 });
    expect(send.mock.calls[2][0].transcript).toEqual(send.mock.calls[1][0].transcript);
  });
});

describe('resume', () => {
  const stored = [
    { role: 'assistant' as const, text: 'Hello Asha', options: [] as string[] },
    { role: 'user' as const, text: 'fever', options: [] as string[] },
    { role: 'assistant' as const, text: 'Since when?', options: ['Today', 'Yesterday'] },
    { role: 'user' as const, text: 'Today', options: [] as string[] },
    { role: 'assistant' as const, text: 'Any cough?', options: ['Yes', 'No'] },
  ];

  it('returns the last assistant message with its options and the right answered, without sending', async () => {
    const { engine, send } = setup([]);
    const turn = await engine.resume(ctx(), stored);
    expect(turn).toEqual({ message: 'Any cough?', options: ['Yes', 'No'], answered: 1, expected: AI_EXPECTED });
    expect(send).not.toHaveBeenCalled();
  });

  it('sends the full stored transcript plus the new reply on the next reply', async () => {
    const { engine, send } = setup([ask('How high?')]);
    await engine.resume(ctx(), stored);
    const turn = await engine.reply('No');
    expect(turn).toMatchObject({ message: 'How high?', answered: 2 });
    expect(turn.complaint).toBeUndefined();
    expect(sentTexts(send.mock.calls[0][0])).toEqual([
      'assistant:Hello Mother', // the name in the saved opening is swapped on the way out
      'user:fever',
      'assistant:Since when?',
      'user:Today',
      'assistant:Any cough?',
      'user:No',
    ]);
  });

  it('uses the language of what the person wrote', async () => {
    const { engine, send } = setup([ask('Aur kuch?')]);
    await engine.resume(ctx(), [
      { role: 'assistant', text: 'Namaste', options: [] },
      { role: 'user', text: 'mujhe bukhar hai', options: [] },
      { role: 'assistant', text: 'Kab se?', options: [] },
    ]);
    await engine.reply('kal se');
    expect(send.mock.calls[0][0].lang).toBe('Hinglish');
  });

  it('still runs the backstop on the next reply', async () => {
    const { engine, send } = setup([]);
    await engine.resume(ctx(), stored);
    const turn = await engine.reply('I cannot breathe');
    expect(send).not.toHaveBeenCalled();
    expect(turn.result?.light).toBe('red');
    expect(turn.answered).toBe(1);
  });

  it('drops an unanswered trailing person message, returning the last assistant turn', async () => {
    const { engine, send } = setup([ask('Next')]);
    const turn = await engine.resume(ctx(), [...stored, { role: 'user', text: 'lost reply', options: [] }]);
    expect(turn.message).toBe('Any cough?');
    await engine.reply('No');
    expect(sentTexts(send.mock.calls[0][0]).slice(-2)).toEqual(['assistant:Any cough?', 'user:No']);
  });

  it('with only the opening stored, takes the next reply as the complaint', async () => {
    const { engine } = setup([ask('Q1')]);
    const turn = await engine.resume(ctx(), [{ role: 'assistant', text: 'Hello Asha', options: [] }]);
    expect(turn).toMatchObject({ message: 'Hello Asha', answered: 0 });
    expect((await engine.reply('fever')).complaint).toBe('fever');
  });

  it('with nothing stored, starts as normal', async () => {
    const { engine } = setup([]);
    const turn = await engine.resume(ctx(), []);
    expect(turn.message).toBe(openingMessage(asha.name, undefined, NOW, 'English'));
  });
});
