import type { CareContext, EngineTurn } from '../../src/engine/CareEngine';
import { PracticeEngine } from '../../src/engine/PracticeEngine';
import {
  closingMessage,
  coldTip,
  emergencyResult,
  heatTip,
  openingMessage,
  ownWordsLine,
  pleaseTapBestLine,
  pleaseTapLine,
  practiceResult,
  prescriptionLine,
  selfHarmLine,
  weatherLine,
} from '../../src/domain/careCopy';
import { detectLanguage } from '../../src/domain/language';
import { questionBanks } from '../../src/domain/questions';
import type { Lang } from '../../src/domain/types';
import type { Weather } from '../../src/weather/weather';
import { member } from '../db/fixtures';
import { CALM_PROBES, URGENT_PROBES } from '../domain/urgentProbes';

const NOW = new Date(2026, 9, 29, 12, 0, 0);
const endedDaysBefore = (days: number) => new Date(2026, 9, 29 - days, 12, 0, 0).toISOString();

const papa = member({ id: 'papa', name: 'Papa', age: 62 });
const baby = member({ id: 'baby', name: 'Anaya', age: 0, kind: 'Child' });
const toddler = member({ id: 'toddler', name: 'Veer', age: 1, kind: 'Child' });

function ctx(over: Partial<CareContext> = {}): CareContext {
  return { member: papa, now: NOW, lang: 'English', ...over };
}

/** The text of option `i` of question `q` (0-based), as the person would tap it. */
function opt(q: number, i: number, lang: Lang = 'English'): string {
  return questionBanks[lang][q].options[i];
}

/** Eight calm answers: every question answered the mildest way. */
const MILD = [
  opt(0, 0),
  'since last night',
  'front of my head',
  opt(3, 0),
  opt(4, 0),
  opt(5, 0),
  opt(6, 0),
  opt(7, 0),
];

/** MILD with answers to questions 4, 5 and 7 chosen by option index. */
function scored(severity: number, trend: number, intake: number): string[] {
  return MILD.map((answer, q) => {
    if (q === 3) return opt(3, severity);
    if (q === 4) return opt(4, trend);
    if (q === 6) return opt(6, intake);
    return answer;
  });
}

/** Start, send the complaint, then each answer. turns[0] is the opening, turns[1] is question 1. */
async function interview(
  engine: PracticeEngine,
  c: CareContext,
  complaint: string,
  answers: string[],
): Promise<EngineTurn[]> {
  const turns = [await engine.start(c)];
  turns.push(await engine.reply(complaint));
  for (const answer of answers) turns.push(await engine.reply(answer));
  return turns;
}

const last = (turns: EngineTurn[]) => turns[turns.length - 1];

describe('PracticeEngine opening', () => {
  it('asks a first check-in in the starting language with no options', async () => {
    const turn = await new PracticeEngine().start(ctx({ lang: 'Hinglish' }));
    expect(turn).toEqual({
      message: 'Aaiye baat karein. Papa ko aaj kya takleef hai?',
      options: [],
      answered: 0,
      expected: 8,
    });
  });

  it('mentions the last check-in: "20 din pehle" when it ended 20 days before now', async () => {
    const turn = await new PracticeEngine().start(
      ctx({
        lang: 'Hinglish',
        lastCheckin: { endedAt: endedDaysBefore(20), light: 'yellow', complaint: 'acidity' },
      }),
    );
    expect(turn.message).toContain('20 din pehle');
    expect(turn.message).toBe(
      '20 din pehle aapne Papa ke baare mein bataya tha: "acidity". Woh takleef ab kaisi hai, aur aaj kya pareshani hai?',
    );
    expect(turn.options).toEqual([]);
    expect(turn.answered).toBe(0);
    expect(turn.expected).toBe(8);
  });

  it('opens in English and Hindi when asked to', async () => {
    const english = await new PracticeEngine().start(ctx({ lang: 'English' }));
    expect(english.message).toBe(openingMessage('Papa', undefined, NOW, 'English'));
    const hindi = await new PracticeEngine().start(ctx({ lang: 'Hindi' }));
    expect(hindi.message).toBe(openingMessage('Papa', undefined, NOW, 'Hindi'));
  });
});

describe('PracticeEngine interview', () => {
  it('takes the first reply as the complaint: returns it once, asks question 1, counts nothing', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    const turn = await engine.reply('  I have a headache ');
    expect(turn.complaint).toBe('I have a headache');
    expect(turn.message).toBe(questionBanks.English[0].message);
    expect(turn.options).toEqual(questionBanks.English[0].options);
    expect(turn.answered).toBe(0);
    expect(turn.expected).toBe(8);
    expect(turn.result).toBeUndefined();

    const next = await engine.reply(opt(0, 0));
    expect(next.complaint).toBeUndefined();
  });

  it('eight mild answers end in a green practice result, and not before', async () => {
    const turns = await interview(new PracticeEngine(), ctx(), 'I have a headache', MILD);
    expect(turns).toHaveLength(10);

    // turns[1] asks question 1; turns[1 + n] follows answer n and asks question n + 1.
    for (let n = 1; n <= 7; n += 1) {
      const turn = turns[1 + n];
      expect(turn.answered).toBe(n);
      expect(turn.expected).toBe(8);
      expect(turn.result).toBeUndefined();
      expect(turn.message).toBe(questionBanks.English[n].message);
      expect(turn.options).toEqual(questionBanks.English[n].options);
    }

    const final = last(turns);
    expect(final.answered).toBe(8);
    expect(final.expected).toBe(8);
    expect(final.options).toEqual([]);
    expect(final.message).toBe('Thank you. Here is what to do next.');
    expect(final.result).toEqual(practiceResult('green', 'English', papa));
    expect(final.result?.light).toBe('green');
    expect(final.result?.practice).toBe(true);
  });

  it('Severe + Getting worse is red', async () => {
    const turns = await interview(new PracticeEngine(), ctx(), 'bad pain', scored(2, 2, 0));
    const final = last(turns);
    expect(final.answered).toBe(8);
    expect(final.result?.light).toBe('red');
    expect(final.result?.practice).toBe(true);
    expect(final.result?.doNow[0]).toMatch(/112/);
    expect(final.message).toBe(closingMessage('red', 'English'));
  });

  it('Moderate only is yellow', async () => {
    const turns = await interview(new PracticeEngine(), ctx(), 'tired', scored(1, 0, 0));
    expect(last(turns).result?.light).toBe('yellow');
    expect(last(turns).result?.practice).toBe(true);
  });

  // [severity, trend, intake] option indexes -> score -> light.
  it.each([
    ['all mild', 0, 0, 0, 'green'],
    ['improving or the same', 0, 1, 0, 'green'],
    ['not sure of the trend (1)', 0, 3, 0, 'yellow'],
    ['not sure of drinking and urine (1)', 0, 0, 3, 'yellow'],
    ['moderate (1)', 1, 0, 0, 'yellow'],
    ['severe (2)', 2, 0, 0, 'yellow'],
    ['getting worse (1)', 0, 2, 0, 'yellow'],
    ['drinking or eating less (1)', 0, 0, 1, 'yellow'],
    ['much less urine (2)', 0, 0, 2, 'yellow'],
    ['moderate + worse (2)', 1, 2, 0, 'yellow'],
    ['moderate + worse + drinking less (3)', 1, 2, 1, 'red'],
    ['severe + worse (3)', 2, 2, 0, 'red'],
    ['severe + much less urine (4)', 2, 0, 2, 'red'],
    ['moderate + much less urine (3)', 1, 0, 2, 'red'],
    ['everything worst (5)', 2, 2, 2, 'red'],
  ])('%s', async (_name, severity, trend, intake, light) => {
    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', scored(severity, trend, intake));
    expect(last(turns).result?.light).toBe(light);
  });

  it('adds one point for a child under 1 year old', async () => {
    const run = async (who: typeof baby, answers: string[]) =>
      last(await interview(new PracticeEngine(), ctx({ member: who }), 'crying', answers)).result?.light;

    expect(await run(baby, MILD)).toBe('yellow'); // 0 + 1
    expect(await run(toddler, MILD)).toBe('green'); // age 1 gets no extra point
    expect(await run(baby, scored(1, 2, 0))).toBe('red'); // 1 + 1 + 1
    expect(await run(toddler, scored(1, 2, 0))).toBe('yellow'); // 1 + 1
  });

  it('scores by option index, in any language', async () => {
    // Severe in Hindi + worse in Hinglish = 2 + 1 = red, even though the starting language is English.
    const answers = MILD.map((a, q) => {
      if (q === 3) return opt(3, 2, 'Hindi');
      if (q === 4) return opt(4, 2, 'Hinglish');
      return a;
    });
    const turns = await interview(new PracticeEngine(), ctx(), 'bad pain', answers);
    expect(last(turns).result?.light).toBe('red');
  });

  it('matches an option by exact text, ignoring case and surrounding spaces', async () => {
    const answers = MILD.map((a, q) => (q === 3 ? '  SEVERE · cannot manage ' : q === 4 ? ' getting worse\n' : a));
    const turns = await interview(new PracticeEngine(), ctx(), 'bad pain', answers);
    expect(last(turns).result?.light).toBe('red');
  });

  // Final review C2 (re-rules Ruling 6): free text at a scored question never scores 0 silently.
  // It is asked again with its buttons; typed again, it counts as the most concerning option.
  it('asks a scored question again after free text, and counts free text typed twice as the most concerning option', async () => {
    const answers = MILD.flatMap((a, q) => {
      if (q === 3) return ['it is quite bad, I cannot do much', 'really bad']; // Severe: 2
      if (q === 4) return ['a bit worse than before', 'worse']; // Getting worse: 1
      if (q === 6) return ['barely drinking', 'very little']; // Much less urine: 2
      return [a];
    });
    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', answers);
    expect(last(turns).answered).toBe(8);
    expect(last(turns).result?.light).toBe('red'); // 2 + 1 + 2
  });

  it('an option of another question is free text where it is typed: asked again, then the tap counts', async () => {
    // "Much less urine" belongs to question 7; typed at question 4 it is asked again, and the tap
    // that follows ("Mild") is what counts.
    const answers = MILD.flatMap((a, q) => (q === 3 ? [opt(6, 2), opt(3, 0)] : [a]));
    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', answers);
    expect(last(turns).result?.light).toBe('green');
  });

  it('moves on after free text: "kal raat se" at question 2 asks question 3', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx({ lang: 'Hinglish' }));
    await engine.reply('pet mein dard hai');
    const q2 = await engine.reply(opt(0, 0, 'Hinglish'));
    expect(q2.message).toBe(questionBanks.Hinglish[1].message);
    expect(q2.answered).toBe(1);

    const q3 = await engine.reply('kal raat se');
    expect(q3.message).toBe(questionBanks.Hinglish[2].message);
    expect(q3.options).toEqual([]);
    expect(q3.answered).toBe(2);
    expect(q3.result).toBeUndefined();
  });

  it('never gives a result before the eighth answer unless something is urgent', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('I feel unwell');
    for (let n = 0; n < 7; n += 1) {
      const turn = await engine.reply(scored(2, 2, 2)[n]); // the worst answers still wait for all eight
      expect(turn.result).toBeUndefined();
    }
  });
});

describe('PracticeEngine emergencies', () => {
  it('"Yes · one of these" at question 1 is red straight away', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('chest feels odd');
    const turn = await engine.reply(opt(0, 1));
    expect(turn.result?.light).toBe('red');
    expect(turn.result?.practice).toBe(true);
    expect(turn.answered).toBe(1);
    expect(turn.options).toEqual([]);
    expect(turn.message).toBe(closingMessage('red', 'English'));
  });

  it.each([
    ['Hindi', opt(0, 1, 'Hindi')],
    ['Hinglish', opt(0, 1, 'Hinglish')],
    ['a bare "yes"', 'Yes'],
    ['a bare "haan"', 'haan'],
    ['a bare "हाँ"', 'हाँ'],
  ])('question 1 answered yes in %s is red', async (_name, answer) => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('chest feels odd');
    expect((await engine.reply(answer)).result?.light).toBe('red');
  });

  it('"Not sure" at question 1 carries on but the result is never green; a bare "yes" elsewhere is not an emergency', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('chest feels odd');
    const next = await engine.reply(opt(0, 2));
    expect(next.result).toBeUndefined();
    expect(next.answered).toBe(1);
    expect(next.message).toBe(questionBanks.English[1].message);

    const unsure = await interview(new PracticeEngine(), ctx(), 'unwell', [opt(0, 2), ...MILD.slice(1)]);
    expect(last(unsure).result?.light).toBe('yellow');

    const answers = MILD.map((a, q) => (q === 5 ? 'yes' : a));
    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', answers);
    expect(last(turns).result?.light).toBe('green');
  });

  it('hinglish emergency mid-interview: red, in Hinglish, and answered stops', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx({ lang: 'Hinglish' }));
    await engine.reply('pet mein dard hai');
    await engine.reply(opt(0, 0, 'Hinglish'));
    await engine.reply('kal raat se');
    const third = await engine.reply('pet ke neeche');
    expect(third.answered).toBe(3);
    expect(third.result).toBeUndefined();

    const turn = await engine.reply('saans nahi aa rahi');
    expect(turn.result?.light).toBe('red');
    expect(turn.result?.practice).toBe(true);
    expect(turn.result?.heading).toBe('Turant madad lein');
    expect(turn.answered).toBe(3);
    expect(turn.expected).toBe(8);
    expect(turn.options).toEqual([]);
    expect(turn.message).toBe(closingMessage('red', 'Hinglish'));
  });

  it('urgent words in the complaint are red at once, and the complaint is still returned', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    const turn = await engine.reply('Papa can\u2019t breathe');
    expect(turn.result?.light).toBe('red');
    expect(turn.complaint).toBe('Papa can\u2019t breathe');
    expect(turn.answered).toBe(0);
    expect(turn.message).toBe(closingMessage('red', 'English'));
  });

  it('a denial in the complaint is not an emergency', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    const turn = await engine.reply('no chest pain, just a cough');
    expect(turn.result).toBeUndefined();
    expect(turn.message).toBe(questionBanks.English[0].message);
  });

  it('urgent words in the last answer give red, not whatever the score says', async () => {
    const answers = [...MILD.slice(0, 7), 'she keeps having a seizure'];
    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', answers);
    const final = last(turns);
    expect(final.result?.light).toBe('red');
    expect(final.answered).toBe(7);
  });

  // People type the answer to the yes / no emergency question in many shapes. Any reply that
  // starts with a yes word is yes, with or without punctuation after it (including the Hindi
  // full stop), because wrongly carrying on is the dangerous mistake.
  it.each([
    'Yes.',
    'yes!',
    'YES',
    'Yes please',
    'yes, chest pain',
    '(yes)',
    '...yes',
    '  yes  ',
    'haan.',
    'Haan, seene mein dard',
    'haan ji',
    'ha',
    'han',
    'ji',
    'ji haan',
    'ji, saans phool rahi hai',
    'जी हा\u0901',
    'जी हा\u0902',
    'हा\u0901।',
    'हा\u0902।',
    'हा\u0901, दर्द है',
    'हा\u0902 जी',
    'जी',
  ])('typing "%s" to question 1 means yes: red', async (answer) => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('chest feels odd');
    const turn = await engine.reply(answer);
    expect(turn.result?.light).toBe('red');
    expect(turn.answered).toBe(1);
  });

  // Final review C1: only a clear no carries on with no penalty. A clear no is a tap on "None of
  // these", or a reply whose every word is a no word ("no", "nahi", "nhi", "na", "none", Hindi
  // "nahin" ...), a polite word ("ji", "jee", Hindi "ji"), "kuch" / "koi", or a word of the "None of
  // these" option, with at least one real no among them.
  it.each([
    ['English', 'No'],
    ['English', 'no.'],
    ['English', 'nope'],
    ['English', 'none'],
    ['English', 'No, none of these'],
    ['English', 'None of these'],
    ['English', 'no no'],
    ['Hinglish', 'nahi'],
    ['Hinglish', 'nahin'],
    ['Hinglish', 'nhi'],
    ['Hinglish', 'nai'],
    ['Hinglish', 'na'],
    ['Hinglish', 'naa'],
    ['Hinglish', 'inmein se kuch nahi'],
    ['Hinglish', 'Inmein se kuch nahi'],
    ['Hinglish', 'kuch nahi'],
    ['Hinglish', 'koi nahi'],
    ['Hinglish', 'nahi ji'],
    ['Hinglish', 'ji nahi'],
    ['Hinglish', 'ji nhi'],
    ['Hinglish', 'jee nahi'],
    ['Hinglish', 'Ji nahin.'],
    ['Hinglish', 'ji, nahi'],
    ['Hinglish', 'ji nai'],
    ['Hinglish', 'no, ji'],
    ['Hindi', 'नही\u0902'],
    ['Hindi', 'नही\u0902\u0964'],
    ['Hindi', 'नही\u0901'],
    ['Hindi', 'नही'],
    ['Hindi', 'ना'],
    ['Hindi', 'इनमे\u0902 से कुछ नही\u0902'],
    ['Hindi', 'कुछ नही\u0902'],
    ['Hindi', 'कोई नही\u0902'],
    ['Hindi', 'जी नही\u0902'],
    ['Hindi', 'जी नही\u0902\u0964'],
    ['Hindi', 'जी नही\u0902 जी'],
    ['Hindi', 'जी नही'],
    ['Hindi', 'नही\u0902 जी'],
  ])('a clear no to question 1 (%s) %j carries on with no penalty', async (_lang, answer) => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('chest feels odd');
    const turn = await engine.reply(answer);
    expect(turn.result).toBeUndefined();
    expect(turn.answered).toBe(1);

    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', [answer, ...MILD.slice(1)]);
    expect(last(turns).result?.light).toBe('green');
  });

  it.each([
    ['English', opt(0, 2, 'English')],
    ['Hinglish', opt(0, 2, 'Hinglish')],
    ['Hindi', opt(0, 2, 'Hindi')],
  ])('"Not sure" at question 1 in %s carries on, and the result is at least yellow', async (_lang, answer) => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('chest feels odd');
    const turn = await engine.reply(answer);
    expect(turn.result).toBeUndefined();
    expect(turn.answered).toBe(1);

    const calm = await interview(new PracticeEngine(), ctx(), 'unwell', [answer, ...MILD.slice(1)]);
    expect(last(calm).result?.light).toBe('yellow');
    // The floor only lifts green: worse answers still reach red.
    const worse = await interview(new PracticeEngine(), ctx(), 'unwell', [answer, ...scored(2, 2, 0).slice(1)]);
    expect(last(worse).result?.light).toBe('red');
  });

  // Mixed or unclear: these start with an unambiguous yes word, so they err towards red.
  // (A leading "ji" is different: "ji nahi" is the ordinary polite no, see the lists above.)
  it.each(['haan nahi', 'ha ha no', 'yes? no', 'haan ji nahi'])(
    'an unclear reply that starts with a yes word errs towards red: %s',
    async (answer) => {
      const engine = new PracticeEngine();
      await engine.start(ctx());
      await engine.reply('chest feels odd');
      expect((await engine.reply(answer)).result?.light).toBe('red');
    },
  );

  it.each([
    ['candrabindu (the standard spelling)', 'सा\u0901स नहीं आ रही'],
    ['anusvara', 'सा\u0902स नहीं आ रही'],
  ])('Hindi "no breath" spelled with %s at question 4 is red at once, in Hindi', async (_name, reply) => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('stomach ache');
    await engine.reply(opt(0, 0));
    await engine.reply('since last night');
    const third = await engine.reply('lower belly');
    expect(third.answered).toBe(3); // question 4 is now being asked
    expect(third.result).toBeUndefined();

    const turn = await engine.reply(reply);
    expect(turn.result?.light).toBe('red');
    expect(turn.result?.practice).toBe(true);
    expect(turn.result?.heading).toBe('तुरंत मदद लें');
    expect(turn.answered).toBe(3);
    expect(turn.message).toBe(closingMessage('red', 'Hindi'));
  });
});

describe('PracticeEngine language', () => {
  it('follows the latest message: an English answer after Hinglish switches the next question to English', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx({ lang: 'Hinglish' }));
    const q1 = await engine.reply('pet mein dard hai');
    expect(q1.message).toBe(questionBanks.Hinglish[0].message);

    const q2 = await engine.reply('None of these');
    expect(q2.message).toBe(questionBanks.English[1].message);

    const q3 = await engine.reply('kal raat se');
    expect(q3.message).toBe(questionBanks.Hinglish[2].message);

    const q4 = await engine.reply('सामने की तरफ');
    expect(q4.message).toBe(questionBanks.Hindi[3].message);
    expect(q4.options).toEqual(questionBanks.Hindi[3].options);
  });

  it('keeps the language when a reply is only a number', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx({ lang: 'Hinglish' }));
    await engine.reply('pet mein dard hai');
    await engine.reply(opt(0, 0, 'Hinglish'));
    const q3 = await engine.reply('2');
    expect(q3.message).toBe(questionBanks.Hinglish[2].message);
  });

  it('starts the questions in the starting language when the complaint does not decide it', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx({ lang: 'Hindi' }));
    const q1 = await engine.reply('3');
    expect(q1.message).toBe(questionBanks.Hindi[0].message);
  });

  it('gives the closing line and the result in the language of the last reply', async () => {
    const answers = [...MILD.slice(0, 7), opt(7, 0, 'Hindi')];
    const turns = await interview(new PracticeEngine(), ctx({ lang: 'English' }), 'headache', answers);
    const final = last(turns);
    expect(final.message).toBe(closingMessage('green', 'Hindi'));
    expect(final.result).toEqual(practiceResult('green', 'Hindi', papa));
  });
});

describe('PracticeEngine lifecycle', () => {
  it('returns the same final turn for any reply after the result', async () => {
    const engine = new PracticeEngine();
    const turns = await interview(engine, ctx(), 'headache', MILD);
    const final = last(turns);
    expect(final.result?.light).toBe('green');

    expect(await engine.reply('one more thing')).toBe(final);
    expect(await engine.reply('saans nahi aa rahi')).toBe(final);
    expect(await engine.reply(opt(0, 1))).toBe(final);
  });

  it('returns the same final turn after an emergency result too', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    const red = await engine.reply('I cannot breathe');
    expect(await engine.reply('hello?')).toBe(red);
  });

  it('ignores a blank reply: it neither answers a question nor counts', async () => {
    const engine = new PracticeEngine();
    const opening = await engine.start(ctx());
    expect(await engine.reply('   ')).toBe(opening);

    const q1 = await engine.reply('headache');
    expect(await engine.reply('')).toBe(q1);
    const q2 = await engine.reply(opt(0, 0));
    expect(q2.answered).toBe(1);
  });

  it('refuses a reply before start()', async () => {
    await expect(new PracticeEngine().reply('hello')).rejects.toThrow(/start/);
  });

  it('start() begins a fresh conversation on the same instance', async () => {
    const engine = new PracticeEngine();
    await interview(engine, ctx(), 'headache', scored(2, 2, 2));
    const turns = await interview(engine, ctx({ member: baby }), 'crying', MILD);
    expect(turns[1].answered).toBe(0);
    expect(turns[2].answered).toBe(1);
    expect(last(turns).result?.light).toBe('yellow'); // fresh score, plus the baby's point
  });

  it('is deterministic: same input, same turns, whatever the clock says', async () => {
    const withClock = async (clock: Date) => {
      jest.useFakeTimers({ now: clock });
      try {
        return await interview(
          new PracticeEngine(),
          ctx({ lastCheckin: { endedAt: endedDaysBefore(20), light: 'green', complaint: 'acidity' } }),
          'acidity again',
          scored(1, 2, 0),
        );
      } finally {
        jest.useRealTimers();
      }
    };
    const a = await withClock(new Date(2001, 0, 1));
    const b = await withClock(new Date(2040, 5, 5));
    expect(a).toEqual(b);
    expect(a[0].message).toContain('20 days ago');
  });

  it('does not use randomness', async () => {
    const random = jest.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random must not be used by the practice engine');
    });
    try {
      const turns = await interview(new PracticeEngine(), ctx(), 'headache', MILD);
      expect(last(turns).result?.light).toBe('green');
    } finally {
      random.mockRestore();
    }
  });
});

// Final review C3: every phrase of the backstop's probe table, in English, Hinglish and Hindi, ends
// the check-in red wherever it is said; the denials and ordinary phrases do not.
describe('PracticeEngine: every backstop probe', () => {
  const rows = URGENT_PROBES.map((p) => [p.group, p.lang, p.text]);

  it.each(rows)('%s (%s): %j as the complaint is red at once', async (_group, _lang, text) => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    const turn = await engine.reply(text);
    expect(turn.result?.light).toBe('red');
    expect(turn.answered).toBe(0);
  });

  it.each(rows)('%s (%s): %j at question 2 is red at once', async (_group, _lang, text) => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('unwell');
    await engine.reply(opt(0, 0));
    const turn = await engine.reply(text);
    expect(turn.result?.light).toBe('red');
    expect(turn.answered).toBe(1);
  });

  it.each(CALM_PROBES.map((p) => [p.group, p.lang, p.text]))(
    '%s (%s): %j as the complaint is not an emergency',
    async (_group, _lang, text) => {
      const engine = new PracticeEngine();
      await engine.start(ctx());
      const turn = await engine.reply(text);
      expect(turn.result).toBeUndefined();
      expect(turn.options).toHaveLength(3); // question 1, the emergency question, in whatever language
      expect(turn.answered).toBe(0);
    },
  );
});

// Final review C1, probe by probe, in English, Hinglish and Hindi.
describe('PracticeEngine emergency question (C1)', () => {
  /** A fresh engine with the complaint given; question 1 is being asked. */
  async function atQuestion1(lang: Lang = 'English') {
    const engine = new PracticeEngine();
    await engine.start(ctx({ lang }));
    await engine.reply('unwell');
    return engine;
  }

  // Naming one of the listed signs, in any language and any words, is yes.
  it.each([
    ['chest', 'English', 'chest pain'],
    ['chest', 'Hinglish', 'seene mein dard'],
    ['chest', 'Hinglish', 'chhati mein dard'],
    ['chest', 'Hindi', 'सीने मे\u0902 दर्द'],
    ['chest', 'Hindi', 'छाती मे\u0902 दर्द'],
    ['fainting', 'English', 'fainting'],
    ['fainting', 'English', 'I feel faint'],
    ['fainting', 'Hinglish', 'behoshi'],
    ['fainting', 'Hindi', 'बेहोशी'],
    ['breathing', 'English', 'breathing problem'],
    ['breathing', 'English', 'short of breath'],
    ['breathing', 'Hinglish', 'saans lene mein dikkat'],
    ['breathing', 'Hinglish', 'sans phool rahi'],
    ['breathing', 'Hindi', 'सा\u0901स लेने मे\u0902 दिक्कत'],
    ['breathing', 'Hindi', 'सा\u0902स फूल रही'],
    ['bleeding', 'English', 'bleeding'],
    ['bleeding', 'Hinglish', 'khoon beh raha'],
    ['bleeding', 'Hindi', 'खून बह रहा'],
    ['bleeding', 'Hindi', 'ख\u093Cून बह रहा'],
    ['weakness', 'English', 'weakness on one side'],
    ['weakness', 'English', 'my arm feels weak'],
    ['weakness', 'Hinglish', 'ek taraf kamzori'],
    ['weakness', 'Hinglish', 'kamjori hai'],
    ['weakness', 'Hindi', 'एक तरफ कमज\u093Cोरी'],
    ['weakness', 'Hindi', 'कमजोरी है'],
  ])('naming a sign (%s, %s) %j is red at once', async (_sign, lang, answer) => {
    const engine = await atQuestion1(lang as Lang);
    const turn = await engine.reply(answer);
    expect(turn.result?.light).toBe('red');
    // 1 when question 1 reads the sign; 0 when the backstop (which now knows fainting) catches it first.
    expect(turn.answered).toBeLessThanOrEqual(1);
    expect(turn.options).toEqual([]);
  });

  // A yes word anywhere in the reply, however it is glued to emoji, zero-width or fullwidth marks.
  it.each([
    ['English', 'yeah'],
    ['English', 'yep'],
    ['English', 'yup'],
    ['English', 'yes\uD83D\uDC4D'],
    ['English', 'yes\uFF01'],
    ['English', 'yes\u200B'],
    ['English', '\uFEFFYes'],
    ['English', 'I think yes'],
    ['Hinglish', 'haanji'],
    ['Hinglish', 'hanji'],
    ['Hinglish', 'haa'],
    ['Hinglish', 'haan\uD83D\uDE22'],
    ['Hinglish', 'shayad haan'],
    ['Hindi', 'हा\u0901जी'],
    ['Hindi', 'हा\u0902जी'],
    ['Hindi', 'हा\u0901'],
    ['Hindi', 'हा\u0902'],
    ['Hindi', 'शायद हा\u0901'],
  ])('a yes word (%s) %j is red at once', async (lang, answer) => {
    const engine = await atQuestion1(lang as Lang);
    const turn = await engine.reply(answer);
    expect(turn.result?.light).toBe('red');
    expect(turn.answered).toBe(1);
  });

  // Anything else is unclear: question 1 is asked once more, with its buttons, and not counted.
  const UNCLEAR: Array<[Lang, string]> = [
    ['English', 'maybe'],
    ['English', 'I think so'],
    ['English', 'yesterday it hurt'],
    ['English', 'hanging on'],
    ['Hinglish', 'thoda sa'],
    ['Hinglish', 'shayad'],
    ['Hinglish', 'hai nahi'],
    ['Hinglish', 'hai na'],
    ['Hindi', 'शायद'],
    ['Hindi', 'थो\u0921\u093Cा सा'],
    ['Hindi', 'पता नही\u0902 है'],
  ];

  it.each(UNCLEAR)('an unclear reply (%s) %j is asked again once, with the buttons, in its language', async (_lang, answer) => {
    const engine = await atQuestion1();
    const turn = await engine.reply(answer);
    const lang = detectLanguage(answer, 'English'); // the language the reply is read as
    expect(turn.result).toBeUndefined();
    expect(turn.answered).toBe(0);
    expect(turn.options).toEqual(questionBanks[lang][0].options);
    expect(turn.message).toBe(`${pleaseTapLine(lang)} ${questionBanks[lang][0].message}`);
  });

  it.each(UNCLEAR)('unclear twice (%s) %j is taken as "Not sure": it carries on, and the result is not green', async (_lang, answer) => {
    const engine = await atQuestion1();
    await engine.reply(answer);
    const second = await engine.reply(answer);
    expect(second.result).toBeUndefined();
    expect(second.answered).toBe(1);

    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', [answer, answer, ...MILD.slice(1)]);
    expect(last(turns).result?.light).toBe('yellow');
  });

  it('after the second asking, a clear no carries on with no penalty, and a yes or a sign is red', async () => {
    const calm = await interview(new PracticeEngine(), ctx(), 'unwell', ['maybe', 'no', ...MILD.slice(1)]);
    expect(last(calm).result?.light).toBe('green');

    for (const answer of ['haan', 'chest pain', opt(0, 1, 'Hindi')]) {
      const engine = await atQuestion1();
      await engine.reply('maybe');
      expect({ answer, light: (await engine.reply(answer)).result?.light }).toEqual({ answer, light: 'red' });
    }

    const unsure = await interview(new PracticeEngine(), ctx(), 'unwell', ['maybe', opt(0, 2), ...MILD.slice(1)]);
    expect(last(unsure).result?.light).toBe('yellow');
  });

  it('asks question 1 again only once', async () => {
    const engine = await atQuestion1();
    const first = await engine.reply('maybe');
    expect(first.answered).toBe(0);
    const second = await engine.reply('maybe');
    expect(second.answered).toBe(1);
    expect(second.message).toBe(questionBanks.English[1].message);
  });

  it('the urgent backstop still comes first: urgent words after an unclear reply are red', async () => {
    const engine = await atQuestion1();
    await engine.reply('maybe');
    const turn = await engine.reply('cant breathe');
    expect(turn.result?.light).toBe('red');
    expect(turn.answered).toBe(0);
  });

  it('no probe row of C1 can end green any more', async () => {
    const PROBES = [
      'chest pain',
      'seene mein dard',
      'fainting',
      'breathing problem',
      'saans lene mein dikkat',
      'khoon beh raha',
      'yeah',
      'yep',
      'haanji',
      'hanji',
      'हा\u0901जी',
      'yes\uD83D\uDC4D',
      'maybe',
      'I think so',
      'thoda sa',
      opt(0, 2),
    ];
    for (const probe of PROBES) {
      // The probe (twice, in case it is asked again), then the calm answers to the rest.
      const engine = new PracticeEngine();
      await engine.start(ctx());
      await engine.reply('unwell');
      let turn = await engine.reply(probe);
      if (turn.result === undefined && turn.answered === 0) turn = await engine.reply(probe);
      for (const answer of MILD.slice(1)) if (turn.result === undefined) turn = await engine.reply(answer);
      expect(turn.result).toBeDefined();
      expect({ probe, green: turn.result?.light === 'green' }).toEqual({ probe, green: false });
    }
  });
});

// Final review C2, probe by probe, in English, Hinglish and Hindi.
describe('PracticeEngine scored questions (C2)', () => {
  const C2: Array<[Lang, string, string, string]> = [
    ['English', 'very bad, cannot get up', 'getting worse quickly', 'not drinking at all'],
    ['Hinglish', 'bahut zyada', 'badh raha hai', 'peshab kam'],
    ['Hindi', 'बहुत ज\u093C्यादा', 'ब\u0922\u093C रहा है', 'पेशाब कम'],
  ];

  it.each(C2)('%s: each typed answer is asked again with its buttons, in that language', async (lang, severity, trend, intake) => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('unwell');
    for (const answer of MILD.slice(0, 3)) await engine.reply(answer);

    for (const [q, typed] of [
      [3, severity],
      [4, trend],
      [6, intake],
    ] as const) {
      const again = await engine.reply(typed);
      const shown = detectLanguage(typed, lang); // the language the reply is read as
      expect(again.result).toBeUndefined();
      expect(again.answered).toBe(q);
      expect(again.options).toEqual(questionBanks[shown][q].options);
      expect(again.message).toBe(`${pleaseTapBestLine(shown)} ${questionBanks[shown][q].message}`);
      const next = await engine.reply(typed); // typed again: counted as the most concerning option
      expect(next.answered).toBe(q + 1);
      if (q === 4) await engine.reply(MILD[5]); // question 6 is not scored
    }
  });

  it.each(C2)('%s: all three typed twice is red (2 + 1 + 2), never green', async (_lang, severity, trend, intake) => {
    const answers = MILD.flatMap((a, q) => {
      if (q === 3) return [severity, severity];
      if (q === 4) return [trend, trend];
      if (q === 6) return [intake, intake];
      return [a];
    });
    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', answers);
    expect(last(turns).result?.light).toBe('red');
  });

  it.each([
    ['severity, as Severe (2)', 3, 1],
    ['trend, as Getting worse (1)', 4, 2],
    ['intake, as Much less urine (2)', 6, 3],
  ] as const)('%s: typed twice alone it makes the result yellow, not green', async (_name, q, column) => {
    for (const row of C2) {
      const text = row[column];
      const answers = MILD.flatMap((a, i) => (i === q ? [text, text] : [a]));
      const turns = await interview(new PracticeEngine(), ctx(), 'unwell', answers);
      expect({ lang: row[0], light: last(turns).result?.light }).toEqual({ lang: row[0], light: 'yellow' });
    }
  });

  it('a tap after the second asking counts as tapped: green is still reachable', async () => {
    for (const [lang, severity, trend, intake] of C2) {
      const answers = MILD.flatMap((a, q) => {
        if (q === 3) return [severity, opt(3, 0, lang)];
        if (q === 4) return [trend, opt(4, 0, lang)];
        if (q === 6) return [intake, opt(6, 0, lang)];
        return [a];
      });
      const turns = await interview(new PracticeEngine(), ctx(), 'unwell', answers);
      expect({ lang, light: last(turns).result?.light }).toEqual({ lang, light: 'green' });
    }
  });

  it('the questions without options still take free text and move on', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('unwell');
    await engine.reply(opt(0, 0));
    expect((await engine.reply('since yesterday morning')).answered).toBe(2);
    expect((await engine.reply('in my lower back')).answered).toBe(3);
  });
});

// Final review I2: "I will describe them / it" asks for the description, and the description goes
// through the backstop before the next question.
describe('PracticeEngine describe options (I2)', () => {
  const LANGS: Lang[] = ['English', 'Hinglish', 'Hindi'];

  /** An engine at question `q` (0-based), every earlier question answered calmly. */
  async function atQuestion(q: number) {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('unwell');
    for (const answer of MILD.slice(0, q)) await engine.reply(answer);
    return engine;
  }

  it.each(LANGS)('tapping the describe option at question 6 (%s) asks for the description, counting nothing', async (lang) => {
    const engine = await atQuestion(5);
    const turn = await engine.reply(opt(5, 1, lang));
    expect(turn.result).toBeUndefined();
    expect(turn.message).toBe(ownWordsLine(lang));
    expect(turn.options).toEqual([]);
    expect(turn.answered).toBe(5);

    const next = await engine.reply('a little fever since yesterday');
    expect(next.answered).toBe(6);
    expect(next.message).toBe(questionBanks.English[6].message);
    expect(next.result).toBeUndefined();
  });

  it.each(LANGS)('tapping the describe option at question 8 (%s) asks for the description before the result', async (lang) => {
    const engine = await atQuestion(7);
    const turn = await engine.reply(opt(7, 1, lang));
    expect(turn.result).toBeUndefined();
    expect(turn.message).toBe(ownWordsLine(lang));
    expect(turn.options).toEqual([]);
    expect(turn.answered).toBe(7);

    const final = await engine.reply('I take medicine for sugar');
    expect(final.answered).toBe(8);
    expect(final.result?.light).toBe('green');
  });

  it.each([
    ['English', 'she is 8 months pregnant and bleeding heavily'],
    ['Hinglish', 'bahut khoon beh raha hai'],
    ['Hindi', 'बहुत खून बह रहा है'],
  ])('a description (%s) %j with urgent words is red at once, at question 6 or 8', async (lang, description) => {
    for (const q of [5, 7]) {
      const engine = await atQuestion(q);
      await engine.reply(opt(q, 1, lang as Lang));
      const turn = await engine.reply(description);
      expect({ q, light: turn.result?.light }).toEqual({ q, light: 'red' });
      expect(turn.answered).toBe(q);
    }
  });

  it('text typed after the result is still ignored', async () => {
    const engine = await atQuestion(7);
    await engine.reply(opt(7, 1));
    const final = await engine.reply('nothing else');
    expect(final.result?.light).toBe('green');
    expect(await engine.reply('she is 8 months pregnant and bleeding heavily')).toBe(final);
  });
});

describe('PracticeEngine self-harm wording', () => {
  it.each([
    ['English', 'I want to die'],
    ['Hinglish', 'marna chahta hoon'],
    ['Hindi', 'आत्महत्या करना चाहता हू\u0901'],
  ])('in the complaint (%s) %j: red, with the Tele-MANAS line first', async (lang, complaint) => {
    const engine = new PracticeEngine();
    await engine.start(ctx({ lang: lang as Lang }));
    const turn = await engine.reply(complaint);
    expect(turn.result?.light).toBe('red');
    expect(turn.result?.doNow[0]).toBe(selfHarmLine(lang as Lang));
    expect(turn.result).toEqual(emergencyResult(lang as Lang, true));
  });

  it('mid-interview too', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('headache');
    await engine.reply(opt(0, 0));
    const turn = await engine.reply('I want to kill myself');
    expect(turn.result?.light).toBe('red');
    expect(turn.result?.doNow[0]).toMatch(/Tele-MANAS 14416/);
  });

  it('other red results have no Tele-MANAS line', async () => {
    const breathing = new PracticeEngine();
    await breathing.start(ctx());
    expect((await breathing.reply('cant breathe')).result).toEqual(emergencyResult('English'));

    const yes = new PracticeEngine();
    await yes.start(ctx());
    await yes.reply('unwell');
    expect((await yes.reply(opt(0, 1))).result).toEqual(emergencyResult('English'));

    const scoredRed = await interview(new PracticeEngine(), ctx(), 'unwell', scored(2, 2, 0));
    expect(last(scoredRed).result).toEqual(emergencyResult('English'));
  });
});

describe('PracticeEngine replay (resume)', () => {
  // An unfinished check-in is resumed by replaying the stored replies through a fresh engine, so a
  // re-asked question and a description in progress must come back exactly as they were.
  it('replaying the same replies ends on the same turn, mid re-ask and mid description', async () => {
    const replies = ['unwell', 'maybe', opt(0, 0), 'since yesterday', 'my head', 'quite bad', opt(3, 1), opt(4, 0), opt(5, 1)];
    const first = new PracticeEngine();
    await first.start(ctx());
    const turns: EngineTurn[] = [];
    for (const reply of replies) turns.push(await first.reply(reply));

    const replayed = new PracticeEngine();
    await replayed.start(ctx());
    let turn: EngineTurn | undefined;
    for (const reply of replies) turn = await replayed.reply(reply);
    expect(turn).toEqual(turns[turns.length - 1]);
    expect(turn?.message).toBe(ownWordsLine('English'));
    expect(turn?.answered).toBe(5);

    // The two engines carry on identically from here.
    expect(await replayed.reply('a mild fever')).toEqual(await first.reply('a mild fever'));
  });
});

// Controller ruling R1b (corrects R1): at the emergency question, a reply that starts with a no word
// and has no yes word is a clear no, even when it names a sign ("no chest pain"). It is red only
// when a contrast word ("but", "lekin", "par", "magar") is followed by a sign, or the backstop fires.
describe('PracticeEngine emergency question: a leading no (R1b)', () => {
  /** A fresh engine with the complaint given; question 1 is being asked. */
  async function atQuestion1() {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('unwell');
    return engine;
  }

  it.each([
    ['English', 'no chest pain'],
    ['English', 'No, no breathing problem'],
    ['English', 'no, breathing is fine'],
    ['English', 'none, no weakness'],
    ['Hinglish', 'nahi hai'],
    ['Hinglish', 'Nahi hai'],
    ['Hinglish', 'nahi, saans theek hai'],
    ['Hinglish', 'koi problem nahi'],
    ['Hinglish', 'nahi, seene mein dard nahi'],
    ['Hinglish', 'nhi koi dikkat nahi'],
    ['Hindi', 'नही\u0902 है'],
    ['Hindi', 'नही\u0902, सा\u0901स ठीक है'],
    ['Hindi', 'कोई तकलीफ\u093C नही\u0902'],
    ['Hindi', 'नही\u0902, सीने मे\u0902 दर्द नही\u0902'],
  ])('(%s) %j is a clear no: it carries on, and calm answers end green', async (_lang, answer) => {
    const engine = await atQuestion1();
    const turn = await engine.reply(answer);
    expect(turn.result).toBeUndefined();
    expect(turn.answered).toBe(1);

    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', [answer, ...MILD.slice(1)]);
    expect(last(turns).result?.light).toBe('green');
  });

  it.each([
    ['English', 'no, but chest pain since morning'],
    ['English', 'no but I feel weak on one side now'],
    ['Hinglish', 'nahi, lekin seene mein dard hai'],
    ['Hinglish', 'nahi par saans phool rahi hai'],
    ['Hinglish', 'nahi magar kamzori hai'],
    ['Hindi', 'नही\u0902, लेकिन सीने मे\u0902 दर्द है'],
    ['Hindi', 'नही\u0902 पर सा\u0902स फूल रही है'],
    ['Hindi', 'नही\u0902, मगर कमज\u093Cोरी है'],
  ])('(%s) %j names a sign after "but": red at once', async (_lang, answer) => {
    const engine = await atQuestion1();
    const turn = await engine.reply(answer);
    expect(turn.result?.light).toBe('red');
  });

  it.each([
    ['English', 'no, but I cant breathe'],
    ['Hinglish', 'nahi... saans nahi aa rahi'],
    ['Hindi', 'नही\u0902, सा\u0901स नही\u0902 आ रही'],
  ])('(%s) %j: the backstop still overrides a leading no', async (_lang, answer) => {
    const engine = await atQuestion1();
    const turn = await engine.reply(answer);
    expect(turn.result?.light).toBe('red');
    expect(turn.answered).toBe(0); // the backstop ends it before the answer is counted
  });

  it.each(['nahi, haan', 'no yes', 'नही\u0902, हा\u0901'])('%j has a yes word as well: red', async (answer) => {
    const engine = await atQuestion1();
    expect((await engine.reply(answer)).result?.light).toBe('red');
  });

  // "kuch" and "koi" mean "some" / "any": only with a real no word are they a no.
  it.each(['kuch seene mein dard hai', 'koi saans ki dikkat hai', 'कुछ सीने मे\u0902 दर्द है'])(
    '%j starts with kuch / koi but has no no word: it names a sign, so red',
    async (answer) => {
      const engine = await atQuestion1();
      expect((await engine.reply(answer)).result?.light).toBe('red');
    },
  );

  // "Don't know" after a leading no is "Not sure", not a no: it carries on, but never ends green.
  it.each(['nahi pata', 'no idea', 'not sure', 'नही\u0902 पता'])('%j is read as "Not sure": the result is at least yellow', async (answer) => {
    const engine = await atQuestion1();
    const turn = await engine.reply(answer);
    expect(turn.result).toBeUndefined();
    expect(turn.answered).toBe(1);

    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', [answer, ...MILD.slice(1)]);
    expect(last(turns).result?.light).toBe('yellow');
  });
});

// Controller ruling R2b: a tapped "Not sure" at a scored question scores 1, so it never ends green.
describe('PracticeEngine scored questions: a tapped "Not sure" (R2b)', () => {
  const LANGS: Lang[] = ['English', 'Hinglish', 'Hindi'];

  it.each(LANGS)('"Not sure" at question 5 (%s), all else mild, ends yellow', async (lang) => {
    const answers = MILD.map((a, q) => (q === 4 ? opt(4, 3, lang) : a));
    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', answers);
    expect(last(turns).result?.light).toBe('yellow');
  });

  it.each(LANGS)('"Not sure" at question 7 (%s), all else mild, ends yellow', async (lang) => {
    const answers = MILD.map((a, q) => (q === 6 ? opt(6, 3, lang) : a));
    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', answers);
    expect(last(turns).result?.light).toBe('yellow');
  });

  it('"Not sure" at both, with Moderate, adds up to red (1 + 1 + 1)', async () => {
    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', scored(1, 3, 3));
    expect(last(turns).result?.light).toBe('red');
  });

  it('question 4 offers no "Not sure"; its options still score 0, 1, 2', () => {
    expect(questionBanks.English[3].options).toHaveLength(3);
  });
});

// Fixes after the device check (N1, N2, N3).
describe('PracticeEngine emergency question: after the device check', () => {
  async function atQuestion1() {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('unwell');
    return engine;
  }

  // N2: a trailing "na" / "ना" is the tag "isn't it?", not a no.
  it.each([
    'kuch seene mein dard hai na',
    'seene mein dard hai na',
    'saans phool rahi hai na',
    'कुछ सीने में दर्द है ना',
  ])('%j ends in the tag "na", so it names a sign: red', async (answer) => {
    const engine = await atQuestion1();
    expect((await engine.reply(answer)).result?.light).toBe('red');
  });

  it.each(['na', 'ना', 'ji na', 'na ji', 'nahi na'])('%j is still a clear no', async (answer) => {
    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', [answer, ...MILD.slice(1)]);
    expect(turns[2].result).toBeUndefined();
    expect(last(turns).result?.light).toBe('green');
  });

  // N1: a leading no followed by a sign it does not deny is not a clear no. It carries on, but the
  // result can never be green.
  it.each([
    ['English', 'no, he is bleeding'],
    ['English', 'no he feels weak'],
    ['Hinglish', 'na, seene mein dard hai'],
    ['Hinglish', 'nahi, khoon aa raha hai'],
    ['Hindi', 'नहीं, सीने में दर्द है'],
  ])('(%s) %j names a sign it does not deny: it carries on, at least yellow', async (_lang, answer) => {
    const engine = await atQuestion1();
    const turn = await engine.reply(answer);
    expect(turn.result).toBeUndefined();
    expect(turn.answered).toBe(1);

    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', [answer, ...MILD.slice(1)]);
    expect(last(turns).result?.light).toBe('yellow');
  });
});

// N3: a description typed after "I will describe them / it" that names a warning sign keeps the
// result from being green; one that denies the sign does not.
describe('PracticeEngine descriptions that name a warning sign', () => {
  async function atQuestion(q: number) {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('unwell');
    for (const answer of MILD.slice(0, q)) await engine.reply(answer);
    return engine;
  }

  async function describeThenCalm(q: number, description: string) {
    const engine = await atQuestion(q);
    await engine.reply(opt(q, 1));
    let turn = await engine.reply(description);
    for (const answer of MILD.slice(q + 1)) turn = await engine.reply(answer);
    return turn;
  }

  it.each([
    'some bleeding from the nose',
    'he feels weak since morning',
    'thoda khoon aaya tha',
    'सीने में हल्का दर्द',
  ])('%j at question 6 or 8: at least yellow', async (description) => {
    for (const q of [5, 7]) {
      const turn = await describeThenCalm(q, description);
      expect({ q, light: turn.result?.light }).toEqual({ q, light: 'yellow' });
    }
  });

  it.each(['no bleeding, just a cough', 'a mild cough', 'I take medicine for sugar'])(
    '%j names no sign: calm answers stay green',
    async (description) => {
      for (const q of [5, 7]) {
        const turn = await describeThenCalm(q, description);
        expect({ q, light: turn.result?.light }).toEqual({ q, light: 'green' });
      }
    },
  );

  it('8 months pregnant and bleeding, at question 8: red', async () => {
    const engine = await atQuestion(7);
    await engine.reply(opt(7, 1));
    expect((await engine.reply('8 months pregnant and bleeding')).result?.light).toBe('red');
  });
});


describe('PracticeEngine weather', () => {
  const HOT: Weather = { tempC: 41, feelsLikeC: 44, humidity: 30, at: '2026-10-29T06:30:00.000Z' };
  const COLD: Weather = { tempC: 6, feelsLikeC: 3, humidity: 70, at: '2026-12-29T06:30:00.000Z' };
  const MILD_DAY: Weather = { tempC: 27, feelsLikeC: 28, humidity: 50, at: '2026-10-29T06:30:00.000Z' };
  const LANGS: Lang[] = ['English', 'Hinglish', 'Hindi'];

  it.each(LANGS)('the opening mentions the weather when there is some (%s)', async (lang) => {
    const turn = await new PracticeEngine().start(ctx({ lang, weather: HOT }));
    expect(turn.message).toContain(weatherLine(HOT, lang));
    expect(turn.message).toBe(openingMessage('Papa', undefined, NOW, lang, HOT));
    // The context comes first and the question is the last thing read.
    expect(turn.message.endsWith(openingMessage('Papa', undefined, NOW, lang))).toBe(true);
    expect(turn.message.startsWith(weatherLine(HOT, lang))).toBe(true);
  });

  it('writes the weather line in each language', () => {
    expect(weatherLine(HOT, 'English')).toBe('Weather near you now: 41°C, feels like 44°C.');
    expect(weatherLine(HOT, 'Hinglish')).toBe('Aapke yahan abhi 41°C hai, 44°C jaisa lag raha hai.');
    expect(weatherLine(HOT, 'Hindi')).toBe('आपके यहाँ अभी 41°C है, 44°C जैसा लग रहा है।');
  });

  it('the opening is exactly as before when there is no weather', async () => {
    const turn = await new PracticeEngine().start(ctx({ lang: 'English' }));
    expect(turn.message).toBe(openingMessage('Papa', undefined, NOW, 'English'));
    expect(turn.message).not.toContain('Weather');
  });

  it('hot weather with "Drinking or eating less" and otherwise mild answers ends yellow', async () => {
    const turns = await interview(new PracticeEngine(), ctx({ weather: HOT }), 'I feel tired', scored(0, 0, 1));
    expect(last(turns).result?.light).toBe('yellow');
  });

  it('hot weather with "Much less urine" and otherwise mild answers ends red', async () => {
    const turns = await interview(new PracticeEngine(), ctx({ weather: HOT }), 'I feel tired', scored(0, 0, 2));
    expect(last(turns).result?.light).toBe('red');
  });

  it('the same answers with no weather end yellow (option 1) and yellow (option 2)', async () => {
    for (const intake of [1, 2]) {
      const turns = await interview(new PracticeEngine(), ctx(), 'I feel tired', scored(0, 0, intake));
      expect({ intake, light: last(turns).result?.light }).toEqual({ intake, light: 'yellow' });
    }
  });

  it('the same answers on a cool day also end yellow, so only the heat adds the point', async () => {
    for (const intake of [1, 2]) {
      const turns = await interview(new PracticeEngine(), ctx({ weather: MILD_DAY }), 'I feel tired', scored(0, 0, intake));
      expect({ intake, light: last(turns).result?.light }).toEqual({ intake, light: 'yellow' });
    }
  });

  it('hot weather with "Not sure" about drinking scores as before: yellow', async () => {
    const hot = await interview(new PracticeEngine(), ctx({ weather: HOT }), 'I feel tired', scored(0, 0, 3));
    const none = await interview(new PracticeEngine(), ctx(), 'I feel tired', scored(0, 0, 3));
    expect(last(hot).result?.light).toBe('yellow');
    expect(last(none).result?.light).toBe('yellow');
  });

  it('hot weather with "All as usual" stays green', async () => {
    const turns = await interview(new PracticeEngine(), ctx({ weather: HOT }), 'I feel tired', MILD);
    expect(last(turns).result?.light).toBe('green');
  });

  it('a green result in hot weather starts doNow with heatTip', async () => {
    const turns = await interview(new PracticeEngine(), ctx({ weather: HOT }), 'I feel tired', MILD);
    const result = last(turns).result;
    expect(result?.light).toBe('green');
    expect(result?.doNow).toEqual([heatTip('English'), ...practiceResult('green', 'English', papa).doNow]);
  });

  it('the tip follows the language the chat ends in', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx({ lang: 'Hinglish', weather: HOT }));
    await engine.reply('mujhe thakan hai');
    let turn: EngineTurn = await engine.reply(opt(0, 0, 'Hinglish'));
    for (let q = 1; q < 8; q += 1) turn = await engine.reply(q === 1 || q === 2 ? 'kal raat se' : opt(q, 0, 'Hinglish'));
    expect(turn.result?.doNow[0]).toBe(heatTip('Hinglish'));
  });

  it('a yellow result in hot weather has heatTip second, right after its first line', async () => {
    const turns = await interview(new PracticeEngine(), ctx({ weather: HOT }), 'I feel tired', scored(1, 0, 0));
    const result = last(turns).result;
    const [first, ...rest] = practiceResult('yellow', 'English', papa).doNow;
    expect(result?.light).toBe('yellow');
    expect(result?.doNow).toEqual([first, heatTip('English'), ...rest]);
  });

  it('a yellow result on a cold day has coldTip second', async () => {
    const turns = await interview(new PracticeEngine(), ctx({ weather: COLD }), 'I feel tired', scored(1, 0, 0));
    const [first, ...rest] = practiceResult('yellow', 'English', papa).doNow;
    expect(last(turns).result?.doNow).toEqual([first, coldTip('English'), ...rest]);
  });

  it('a cold day starts doNow with coldTip, and a mild day adds nothing', async () => {
    const cold = last(await interview(new PracticeEngine(), ctx({ weather: COLD }), 'I feel tired', MILD)).result;
    expect(cold?.doNow).toEqual([coldTip('English'), ...practiceResult('green', 'English', papa).doNow]);

    const mild = last(await interview(new PracticeEngine(), ctx({ weather: MILD_DAY }), 'I feel tired', MILD)).result;
    expect(mild).toEqual(practiceResult('green', 'English', papa));
  });

  it('writes the tips in each language', () => {
    expect(heatTip('English')).toBe('It is very hot today: keep drinking water and stay in the shade.');
    expect(heatTip('Hinglish')).toBe('Aaj bahut garmi hai: paani peete rahein aur chhaon mein rahein.');
    expect(coldTip('English')).toBe('It is cold today: keep warm and drink warm fluids.');
    expect(coldTip('Hinglish')).toBe('Aaj thand hai: garam kapde pehnein aur garam cheezein piyein.');
    expect(heatTip('Hindi')).toBe('आज बहुत गर्मी है: पानी पीते रहें और छाँव में रहें।');
    expect(coldTip('Hindi')).toBe('आज ठंड है: गरम कपड़े पहनें और गरम चीज़ें पिएँ।');
  });

  it('a red result gets no weather tip', async () => {
    for (const weather of [HOT, COLD]) {
      const turns = await interview(new PracticeEngine(), ctx({ weather }), 'I feel tired', scored(2, 2, 0));
      expect(last(turns).result).toEqual(practiceResult('red', 'English', papa));
    }
    const engine = new PracticeEngine();
    await engine.start(ctx({ weather: HOT }));
    expect((await engine.reply('chest pain and cannot breathe')).result).toEqual(emergencyResult('English'));
  });

  it('no weather: results are exactly as before', async () => {
    for (const answers of [MILD, scored(1, 1, 1), scored(2, 2, 2)]) {
      const plain = last(await interview(new PracticeEngine(), ctx(), 'I feel tired', answers)).result;
      const light = plain?.light ?? 'green';
      expect(plain).toEqual(practiceResult(light, 'English', papa));
    }
  });
});

describe('PracticeEngine prescription', () => {
  const RX = { visitDate: '2026-10-12', doctor: 'Dr Sharma' };
  const HOT: Weather = { tempC: 41, feelsLikeC: 44, humidity: 30, at: '2026-10-29T06:30:00.000Z' };
  const LANGS: Lang[] = ['English', 'Hinglish', 'Hindi'];

  it('writes the line in each language, with the date as formatDate prints it', () => {
    expect(prescriptionLine(RX, 'English')).toBe('I can see the prescription from Dr Sharma on 12 Oct 2026.');
    expect(prescriptionLine(RX, 'Hinglish')).toBe('Mujhe 12 Oct 2026 ki Dr Sharma wali parchi dikh rahi hai.');
    expect(prescriptionLine(RX, 'Hindi')).toBe('मुझे 12 Oct 2026 की Dr Sharma वाली पर्ची दिख रही है।');
  });

  it.each(LANGS)('the opening mentions the latest prescription (%s)', async (lang) => {
    const turn = await new PracticeEngine().start(ctx({ lang, latestPrescription: RX }));
    expect(turn.message).toContain(prescriptionLine(RX, lang));
    expect(turn.message).toBe(openingMessage('Papa', undefined, NOW, lang, undefined, RX));
    // The question is still the last thing read.
    expect(turn.message.endsWith(openingMessage('Papa', undefined, NOW, lang))).toBe(true);
    expect(turn.message.startsWith(prescriptionLine(RX, lang))).toBe(true);
  });

  it('comes after the weather line and before the question', async () => {
    const turn = await new PracticeEngine().start(ctx({ weather: HOT, latestPrescription: RX }));
    const weather = turn.message.indexOf(weatherLine(HOT, 'English'));
    const rx = turn.message.indexOf(prescriptionLine(RX, 'English'));
    expect(weather).toBeGreaterThan(-1);
    expect(rx).toBeGreaterThan(weather);
    expect(turn.message.indexOf(openingMessage('Papa', undefined, NOW, 'English'))).toBeGreaterThan(rx);
    expect(turn.message.endsWith(openingMessage('Papa', undefined, NOW, 'English'))).toBe(true);
  });

  it.each(LANGS)('a doctor name is optional: the line still reads (%s)', async (lang) => {
    const none = { visitDate: '2026-10-12', doctor: '' };
    const blank = { visitDate: '2026-10-12', doctor: '   ' };
    expect(prescriptionLine(blank, lang)).toBe(prescriptionLine(none, lang));
    expect(prescriptionLine(none, lang)).toContain('12 Oct 2026');
    const turn = await new PracticeEngine().start(ctx({ lang, latestPrescription: none }));
    expect(turn.message).toContain(prescriptionLine(none, lang));
  });

  it('with no doctor says "from the visit on" in English', () => {
    expect(prescriptionLine({ visitDate: '2026-10-12', doctor: '' }, 'English')).toBe(
      'I can see the prescription from the visit on 12 Oct 2026.',
    );
  });

  it('without one the opening is unchanged', async () => {
    const turn = await new PracticeEngine().start(ctx({ lang: 'English' }));
    expect(turn.message).toBe(openingMessage('Papa', undefined, NOW, 'English'));
    expect(turn.message).not.toContain('prescription');
  });
});
