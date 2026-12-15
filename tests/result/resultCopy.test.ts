// The words the result screen adds itself, in English, Hindi and Hinglish. The product rules for
// result copy apply to them as much as to the engine's: no diagnosis, no disease names, no numbers or
// doses.

import * as copy from '../../src/result/resultCopy';
import type { Lang } from '../../src/domain/types';

const LANGS: readonly Lang[] = ['English', 'Hindi', 'Hinglish'];

/** Every string the copy file exports, in every language, whether a constant, a list or a function's answer. */
function allWords(): string[] {
  const words: string[] = [];
  const add = (said: unknown) => {
    if (typeof said === 'string') words.push(said);
    else if (Array.isArray(said)) words.push(...(said as string[]));
  };
  for (const value of Object.values(copy)) {
    if (typeof value !== 'function') {
      add(value);
      continue;
    }
    for (const lang of LANGS) {
      // Functions take the language, or a light or a name first and the language second.
      add((value as (a: unknown, b?: unknown) => unknown)(lang));
      for (const first of ['green', 'yellow', 'red', 'Papa']) add((value as (a: unknown, b?: unknown) => unknown)(first, lang));
    }
  }
  return words;
}

describe('result copy', () => {
  it('has the words it is meant to have', () => {
    expect(allWords().length).toBeGreaterThan(45);
  });

  it('never says "diagnosis"', () => {
    for (const word of allWords()) expect(word).not.toMatch(/diagnos|निदान|nidaan/i);
  });

  it('has no number but the emergency number', () => {
    for (const word of allWords()) expect(word.replace(/112/g, '')).not.toMatch(/\d/);
  });

  it('says the two ways a failed emergency action is put right, in plain words', () => {
    expect(copy.callFailed()).toBe('Please dial 112 on your phone.');
    expect(copy.nearestFailed()).toBe('Please open Maps and search for the nearest hospital.');
  });

  it.each([
    ['English', 'Call 112', 'Result for Papa'],
    ['Hindi', '112 पर कॉल करें', 'Papa का नतीजा'],
    ['Hinglish', '112 par call karein', 'Papa ka nateeja'],
  ] as const)('speaks %s', (lang, call, title) => {
    expect(copy.call112(lang)).toBe(call);
    expect(copy.resultFor('Papa', lang)).toBe(title);
  });

  it('keeps 112 in every language, so the number is never lost in translation', () => {
    for (const lang of LANGS) {
      expect(copy.call112(lang)).toContain('112');
      expect(copy.callFailed(lang)).toContain('112');
    }
  });
});
