// Found in the build review of 22 Dec 2026: worrying complaints with calm taps ended green.
import { emergencyResult, infantAgeQuestion } from '../../src/domain/careCopy';
import { questionBanks } from '../../src/domain/questions';
import type { Lang, Member } from '../../src/domain/types';
import type { EngineTurn } from '../../src/engine/CareEngine';
import { PracticeEngine } from '../../src/engine/PracticeEngine';
import { member } from '../db/fixtures';

const opt = (q: number, i: number, lang: Lang = 'English') => questionBanks[lang][q].options[i];
const CALM = [opt(0, 0), 'today', 'all over', opt(3, 0), opt(4, 1), opt(5, 0), opt(6, 0), opt(7, 0)];

async function run(who: Member, complaint: string, answers: string[] = CALM, lang: Lang = 'English') {
  const engine = new PracticeEngine();
  let turn = await engine.start({ member: who, now: new Date(2026, 11, 22), lang });
  for (const text of [complaint, ...answers]) turn = await engine.reply(text);
  return turn;
}
const light = (turn: EngineTurn) => turn.result?.light;

const adult = member({ id: 'a', age: 45 });
const elder = member({ id: 'e', age: 64, conditions: ['Diabetes'] });
const baby = member({ id: 'b', age: 0, kind: 'Child' });

describe('a worrying complaint with calm answers is never green', () => {
  it.each(['chest pain', 'he is talking strangely', 'pet mein dard aur ulti', 'सीने में दर्द है'])(
    '%j: yellow',
    async (complaint) => expect(light(await run(adult, complaint))).toBe('yellow'),
  );

  // Yellow until 24 Dec 2026. Sudden confusion is a danger sign in its own right (see signs/emergencies.ts).
  it('sudden confusion is red at once', async () => {
    expect(light(await run(adult, 'suddenly confused and not recognising family', []))).toBe('red');
  });

  it('the same words typed at a later free question count too', async () => {
    const answers = CALM.map((a, q) => (q === 2 ? 'tightness in the chest' : a));
    expect(light(await run(adult, 'unwell', answers))).toBe('yellow');
  });

  it('an ordinary complaint can still be green', async () => {
    expect(light(await run(adult, 'a mild cough'))).toBe('green');
  });
});

describe('an older person with a long-term condition', () => {
  it('is never green', async () => expect(light(await run(elder, 'a mild cough'))).toBe('yellow'));
  it('can be green when under 60, or with no condition', async () => {
    expect(light(await run({ ...elder, age: 59 }, 'a mild cough'))).toBe('green');
    expect(light(await run({ ...elder, conditions: [] }, 'a mild cough'))).toBe('green');
  });
});

describe('the age in the profile', () => {
  it('makes a baby who will not feed red, and an adult with the same words not', async () => {
    expect(light(await run(baby, 'not taking milk since morning', []))).toBe('red');
    expect(light(await run(adult, 'not taking milk since morning', []))).toBeUndefined();
  });

  it('counts in a later typed answer too', async () => {
    const answers = [CALM[0], 'today', 'loose motions and his eyes look sunken'];
    expect(light(await run({ ...baby, age: 2 }, 'unwell', answers))).toBe('red');
  });
});

describe('fever in a baby', () => {
  it('asks first whether the baby is under 3 months, and counts nothing for it', async () => {
    const turn = await run(baby, 'fever since morning', []);
    expect(turn).toEqual({
      ...infantAgeQuestion('English'),
      answered: 0,
      expected: 8,
      complaint: 'fever since morning',
    });
  });

  it.each(['Yes', 'haan', 'हाँ', '2 months', '2 mahine', '10 days', '६ हफ्ते', '2 महीने', 'No, 2 months'])('%j: red at once', async (answer) => {
    const turn = await run(baby, 'fever since morning', [answer]);
    expect(turn.result?.light).toBe('red');
    expect(turn.result?.doNow).toHaveLength(emergencyResult('English').doNow.length);
  });

  it.each(['No', 'nahi', 'नहीं', '3 months', '8 mahine', '5 months 10 days', 'No, fever for 3 days', 'nahi, 3 din se bukhar hai'])('%j: carries on with question 1', async (answer) => {
    const turn = await run(baby, 'fever since morning', [answer]);
    expect(turn.result).toBeUndefined();
    expect(turn.answered).toBe(0);
    expect(turn.complaint).toBeUndefined();
    expect(Object.values(questionBanks).map((bank) => bank[0].message)).toContain(turn.message);
  });

  it('asks once more when unclear, and takes a second unclear answer as the careful one', async () => {
    const again = await run(baby, 'fever since morning', ['she is small']);
    expect(again.result).toBeUndefined();
    expect(again.options).toEqual(infantAgeQuestion('English').options);
    expect(light(await run(baby, 'fever since morning', ['she is small', 'very small']))).toBe('red');
  });

  it('asks when the fever first comes up in the very last answer', async () => {
    const answers = [...CALM.slice(0, 7), opt(7, 1), 'she has a fever'];
    const asked = await run(baby, 'crying', answers);
    expect(asked.result).toBeUndefined();
    expect(asked.options).toEqual(infantAgeQuestion('English').options);
    expect(light(await run(baby, 'crying', [...answers, 'Yes']))).toBe('red');
    expect(light(await run(baby, 'crying', [...answers, 'No']))).toBe('yellow');
  });

  it('asks only once, and never for a child of one or more', async () => {
    expect(light(await run(baby, 'fever', ['No', CALM[0], 'fever began today', ...CALM.slice(2)]))).toBe('yellow');
    const toddler = await run({ ...baby, age: 1 }, 'fever', []);
    expect(toddler.message).toBe(questionBanks.English[0].message);
  });

  it.each(['her body is cold to touch', 'badan thanda hai', 'शरीर ठंडा है'])('asks the same for a cold body: %j', async (complaint) => {
    const asked = await run(baby, complaint, []);
    expect(Object.values(infantAgeQuestion('English').options)).toHaveLength(asked.options.length);
    expect(asked.answered).toBe(0);
    expect(light(await run(baby, complaint, ['Yes']))).toBe('red');
    expect(light(await run(baby, complaint, ['No', ...CALM]))).toBe('yellow');
  });

  it('does not ask when the words already say the baby is that young', async () => {
    expect(light(await run(baby, 'my 10 day old baby has a fever', []))).toBe('red');
  });

  it('other urgent words in the answer are still red', async () => {
    expect(light(await run(baby, 'fever', ['she is not breathing']))).toBe('red');
  });
});
