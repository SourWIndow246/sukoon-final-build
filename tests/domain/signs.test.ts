import { needsCaution, hasFeverWords, hasColdBodyWords } from '../../src/domain/caution';
import { questionBanks } from '../../src/domain/questions';
import { hasSelfHarmWords, hasUrgentWords } from '../../src/domain/urgent';
import { CALM, NOT_RED, RED, SELF_HARM_RED, WORRYING, type SignProbe } from './signProbes';

const table = (probes: readonly SignProbe[]) => probes.map((p) => [p.sign, p.lang, p.text, p.age] as const);

describe('clear emergencies, by sign', () => {
  it.each(table(RED))('%s (%s): %j is urgent', (_sign, _lang, text, age) => {
    expect(hasUrgentWords(text, { age })).toBe(true);
    expect(hasSelfHarmWords(text)).toBe(false);
  });

  it.each(table(SELF_HARM_RED))('%s (%s): %j is urgent and self-harm', (_sign, _lang, text) => {
    expect(hasUrgentWords(text)).toBe(true);
    expect(hasSelfHarmWords(text)).toBe(true);
  });

  it('covers every sign in all three languages', () => {
    const langs: Record<string, Set<string>> = {};
    for (const { sign, lang } of [...RED, ...SELF_HARM_RED]) (langs[sign] ??= new Set()).add(lang);
    for (const [sign, seen] of Object.entries(langs)) {
      expect({ sign, langs: [...seen].sort() }).toEqual({ sign, langs: ['English', 'Hindi', 'Hinglish'] });
    }
  });
});

describe('worrying but unclear words', () => {
  it.each(table(WORRYING))('%s (%s): %j is not red, and never green', (_sign, _lang, text, age) => {
    expect(hasUrgentWords(text, { age })).toBe(false);
    expect(needsCaution(text, { age })).toBe(true);
  });
});

describe('ordinary complaints, denials and history', () => {
  it.each(table(CALM))('%s (%s): %j can still end green', (_sign, _lang, text, age) => {
    expect(hasUrgentWords(text, { age })).toBe(false);
    expect(hasSelfHarmWords(text)).toBe(false);
    expect(needsCaution(text, { age })).toBe(false);
  });

  it.each(table(NOT_RED))('%s (%s): %j is not red', (_sign, _lang, text, age) => {
    expect(hasUrgentWords(text, { age })).toBe(false);
    expect(hasSelfHarmWords(text)).toBe(false);
  });
});

describe('age changes what the words mean', () => {
  it.each(['not taking milk', 'doodh nahi pi raha', 'दूध नहीं पी रहा'])('%j is red under one, not for an adult', (text) => {
    expect(hasUrgentWords(text, { age: 0 })).toBe(true);
    expect(hasUrgentWords(text, { age: 30 })).toBe(false);
  });

  it('works without an age: only words that say how old the person is can count', () => {
    expect(hasUrgentWords('hot tea spilled on her hand')).toBe(false);
    expect(hasUrgentWords('my 10 day old baby has a fever')).toBe(true);
  });
});

describe('fever and cold in a baby', () => {
  it.each(['his body is very hot', 'temperature is 100.8', 'badan tap raha hai', 'शरीर तप रहा है', 'has a temperature since evening'])(
    '%j is a fever',
    (text) => expect(hasFeverWords(text)).toBe(true),
  );
  it.each(['no temperature', 'body is not hot', 'bp is 100', 'it is a hot day'])('%j is not a fever', (text) =>
    expect(hasFeverWords(text)).toBe(false),
  );
  it.each(['her body is cold', 'haath pair thande hain', 'शरीर ठंडा है', 'hands and feet are cold'])('%j is a cold body', (text) =>
    expect(hasColdBodyWords(text)).toBe(true),
  );
  it.each(['has a cold', 'cold and cough', 'thand lag gayi', 'cold water', 'body is not cold'])('%j is not a cold body', (text) =>
    expect(hasColdBodyWords(text)).toBe(false),
  );
});

it('no answer button is read as an emergency, at any age', () => {
  const options = Object.values(questionBanks).flatMap((bank) => bank.flatMap((question) => [...question.options]));
  for (const age of [0, 3, 40, 80]) {
    expect(options.filter((option) => hasUrgentWords(option, { age }))).toEqual([]);
  }
});

describe('speed', () => {
  const filler = [
    'a'.repeat(2000),
    'saans '.repeat(334),
    'no '.repeat(667),
    'khoon bahut dard sir gir '.repeat(80),
    'chest pain and swelling not '.repeat(72),
    'सिर में दर्द है और '.repeat(105),
    'blood . , ! ? '.repeat(143),
    ' '.repeat(2000),
    "can't cannot can not ".repeat(95),
    'one side of the face '.repeat(95),
  ];
  // Generous next to the real few milliseconds, so a busy computer does not fail it; backtracking would take seconds.
  it.each(filler.map((text, i) => [i, text.slice(0, 2000)] as const))('message %i of 2,000 characters is judged quickly', (_i, text) => {
    hasUrgentWords(text, { age: 3 }); // warm up
    const times = Array.from({ length: 5 }, () => {
      const from = performance.now();
      hasUrgentWords(text, { age: 3 });
      needsCaution(text, { age: 3 });
      return performance.now() - from;
    });
    expect(Math.min(...times)).toBeLessThan(25);
  });
});
