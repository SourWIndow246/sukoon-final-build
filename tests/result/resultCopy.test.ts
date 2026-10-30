// The words the result screen adds itself. The product rules for result copy apply to them as much
// as to the engine's: no diagnosis, no disease names, no numbers or doses.

import * as copy from '../../src/result/resultCopy';

/** Every string the copy file exports, whether it is a constant, a list or a function's answer. */
function allWords(): string[] {
  const words: string[] = [];
  for (const value of Object.values(copy)) {
    if (typeof value === 'string') words.push(value);
    else if (Array.isArray(value)) words.push(...(value as string[]));
    else if (typeof value === 'function') {
      for (const light of ['green', 'yellow', 'red'] as const) {
        const said = (value as (arg: string) => unknown)(light);
        if (typeof said === 'string') words.push(said);
      }
    }
  }
  return words;
}

describe('result copy', () => {
  it('has the words it is meant to have', () => {
    expect(allWords().length).toBeGreaterThan(15);
  });

  it('never says "diagnosis"', () => {
    for (const word of allWords()) expect(word).not.toMatch(/diagnos/i);
  });

  it('has no number but the emergency number', () => {
    for (const word of allWords()) expect(word.replace(/112/g, '')).not.toMatch(/\d/);
  });

  it('says the two ways a failed emergency action is put right, in plain words', () => {
    expect(copy.CALL_FAILED).toBe('Please dial 112 on your phone.');
    expect(copy.NEAREST_FAILED).toBe('Please open Maps and search for the nearest hospital.');
  });
});
