/** @jest-environment node */
// The words of the first screens and of logging in: all three languages, each in its own letters.

import * as copy from '../../src/auth/authCopy';
import { deleteProblem } from '../../src/settings/settingsCopy';
import type { Lang } from '../../src/domain/types';

const DEVANAGARI = /[ऀ-ॿ]/;
const CODES: copy.AuthProblemCode[] = [
  'noSignal', 'tooMany', 'badEmail', 'shortCode', 'wrongCode', 'sendFailed',
  'verifyFailed', 'noGoogleAccount', 'googleFailed', 'notSetUp', 'deleteFailed', 'logInAgain',
];

const { AuthProblem, authProblemText, authProblemWords, codeSentTo, newCodeIn, CHOOSE_LANGUAGE, ...plain } = copy;
const LINES: [string, (lang: Lang) => string][] = [
  ...Object.entries(plain),
  ['codeSentTo', (lang) => codeSentTo('a@b.in', lang)],
  ['newCodeIn', (lang) => newCodeIn(20, lang)],
  ['anything else', (lang) => authProblemWords(new TypeError('raw server wording'), lang)],
  ...CODES.map((code): [string, (lang: Lang) => string] => [code, (lang) => authProblemText(code, lang)]),
];

describe.each(LINES)('%s', (_name, words) => {
  it('is written in all three languages', () => {
    expect(words('Hindi')).toMatch(DEVANAGARI);
    expect(words('Hindi').replace(/Google|a@b\.in/g, '')).not.toMatch(/[a-z]/i);
    for (const lang of ['English', 'Hinglish'] as const) {
      expect(words(lang).trim()).not.toBe('');
      expect(words(lang)).not.toMatch(DEVANAGARI);
    }
    expect(words('Hinglish')).not.toBe(words('English'));
  });
});

describe('the first question', () => {
  it('can be read by someone who reads only Hindi, or only English', () => {
    expect(CHOOSE_LANGUAGE.some((line) => DEVANAGARI.test(line))).toBe(true);
    expect(CHOOSE_LANGUAGE.some((line) => !DEVANAGARI.test(line))).toBe(true);
  });
});

describe('an account problem', () => {
  it('is said in the language of the screen, and never in the words of the server', () => {
    expect(authProblemWords(new AuthProblem('wrongCode'), 'Hindi')).toBe(authProblemText('wrongCode', 'Hindi'));
    expect(authProblemWords(new Error('SMTP exploded'), 'English')).toBe('Something went wrong. Please try again.');
  });

  // Settings tells them apart by the English message.
  it('is still understood by Settings when an account could not be deleted', () => {
    const said = (['noSignal', 'logInAgain', 'deleteFailed'] as const).map((code) => deleteProblem(new AuthProblem(code), 'Hindi'));
    expect(new Set(said).size).toBe(3);
  });
});
