import type { CareContext, EngineTurn } from '../../src/engine/CareEngine';
import { PracticeEngine } from '../../src/engine/PracticeEngine';
import { closingMessage, openingMessage, practiceResult } from '../../src/domain/careCopy';
import { questionBanks } from '../../src/domain/questions';
import type { Lang } from '../../src/domain/types';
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
      'Papa, 20 din pehle aapne bataya tha: "acidity". Woh ab kaisi hai, aur aaj kya takleef hai?',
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
    ['improving, same or not sure', 0, 3, 0, 'green'],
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

  it('scores free text as 0, even where an option would score', async () => {
    const answers = MILD.map((a, q) => {
      if (q === 3) return 'it is quite bad, I cannot do much'; // not the "Severe" option text
      if (q === 4) return 'a bit worse than before';
      if (q === 6) return 'barely drinking';
      return a;
    });
    const turns = await interview(new PracticeEngine(), ctx(), 'unwell', answers);
    expect(last(turns).result?.light).toBe('green');
  });

  it('does not score an option of another question', async () => {
    // "Much less urine" belongs to question 7; typed at question 4 it is free text.
    const answers = MILD.map((a, q) => (q === 3 ? opt(6, 2) : a));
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

  it('"Not sure" at question 1 carries on, and a bare "yes" elsewhere is not an emergency', async () => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('chest feels odd');
    const next = await engine.reply(opt(0, 2));
    expect(next.result).toBeUndefined();
    expect(next.message).toBe(questionBanks.English[1].message);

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
    expect(turn.result?.heading).toBe('Abhi doctor ki madad lein');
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

  // The other direction: a reply that starts with a clear no, or is only a word that merely
  // begins with the same letters as a yes word, must not become yes.
  it.each([
    'No',
    'no.',
    'No, none of these',
    'None of these',
    'nahi',
    'Nahi hai',
    'nahin',
    'inmein se kuch nahi',
    'Inmein se kuch nahi',
    'Not sure',
    'Pata nahi',
    'नही\u0902',
    'नही\u0902।',
    'इनमें से कुछ नही\u0902',
    'पता नही\u0902',
    'yesterday it hurt',
    'hanging on',
    'hai nahi',
    'nahi ji',
    'ji nahi',
    'Ji nahin.',
    'ji, nahi',
    'ji nai',
    'जी नही\u0902',
    'जी नही\u0902।',
    'जी नही\u0902 जी',
    'जी नही',
    'no, ji',
    'नही\u0902 जी',
  ])('typing "%s" to question 1 is not yes: the interview carries on', async (answer) => {
    const engine = new PracticeEngine();
    await engine.start(ctx());
    await engine.reply('chest feels odd');
    const turn = await engine.reply(answer);
    expect(turn.result).toBeUndefined();
    expect(turn.answered).toBe(1);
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
    expect(turn.result?.heading).toBe('अभी डॉक्टर की मदद लें');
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
