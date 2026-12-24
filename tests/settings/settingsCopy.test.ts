// Every line of Settings and of backing up, in all three languages: none missing, Hindi in Devanagari,
// Hinglish in Roman letters, and the same numbers in each. The word people are asked to type is one
// that is accepted.

import { AuthProblem, authProblemText } from '../../src/auth/authCopy';
import * as backupCopy from '../../src/backup/backupCopy';
import type { Lang } from '../../src/domain/types';
import { isDeleteWord } from '../../src/history/DeleteCheckinSheet';
import * as settingsCopy from '../../src/settings/settingsCopy';

const DEVANAGARI = /[ऀ-ॿ]/;
/** Names that stay as they are inside Hindi. */
const LATIN_IN_HINDI = /AI|Groq|Drive/g;

type Say = (lang: Lang) => string;
const byLang = (file: Record<string, unknown>, skip: string[]) =>
  Object.entries(file).filter((entry): entry is [string, Say] => typeof entry[1] === 'function' && !skip.includes(entry[0]));

const INSIDE = { people: 0, checkins: 0, prescriptions: 0, photos: 0, photosLeftOut: 0, ai: false };

const COPY: [string, Say][] = [
  ...byLang(settingsCopy, ['lookName', 'onOff', 'deleteProblem']),
  ...byLang(backupCopy, ['whatIsInside', 'photosNotInside', 'isRestoreWord', 'backupFileName']),
  ...(['dark', 'light', 'system'] as const).map((mode): [string, Say] => [`look: ${mode}`, (lang) => settingsCopy.lookName(mode, lang)]),
  ['on', (lang) => settingsCopy.onOff(true, lang)],
  ['off', (lang) => settingsCopy.onOff(false, lang)],
  ['whatIsInside', (lang) => backupCopy.whatIsInside({ ...INSIDE, people: 5, checkins: 12, prescriptions: 3, photos: 2 }, lang)],
  ['photosNotInside: 1', (lang) => backupCopy.photosNotInside(1, lang)],
  ['photosNotInside: 4', (lang) => backupCopy.photosNotInside(4, lang)],
  ['deleteProblem', (lang) => settingsCopy.deleteProblem(new Error('anything'), lang)],
];

it.each(COPY)('%s', (_name, words) => {
  const [en, hi, hing] = (['English', 'Hindi', 'Hinglish'] as const).map(words);
  for (const line of [en, hi, hing]) expect(line.trim()).not.toBe('');
  expect(hi).toMatch(DEVANAGARI);
  expect(hi.replace(LATIN_IN_HINDI, '')).not.toMatch(/[a-z]/i);
  for (const line of [en, hing]) expect(line).not.toMatch(DEVANAGARI);
  const numbers = (line: string) => (line.match(/\d+/g) ?? []).sort();
  expect(numbers(hi)).toEqual(numbers(en));
  expect(numbers(hing)).toEqual(numbers(en));
});

it.each([
  ['English', 'DELETE', 'RESTORE'],
  ['Hindi', 'हटाएँ', 'वापस'],
  ['Hinglish', 'HATAO', 'WAPAS'],
] as const)('asks in %s for words that are then accepted', (lang, toDelete, toRestore) => {
  expect(settingsCopy.deleteTypeWord(lang)).toContain(toDelete);
  expect(isDeleteWord(toDelete)).toBe(true);
  expect(backupCopy.restoreTypeWord(lang)).toContain(toRestore);
  expect(backupCopy.isRestoreWord(toRestore)).toBe(true);
});

it('does not take one word for the other, or an empty box', () => {
  for (const wrong of ['', ' ', 'DELETE', 'हटाएँ', 'RESTOR']) expect(backupCopy.isRestoreWord(wrong)).toBe(false);
});

it.each([
  ['English', 'This backup has 1 person and 1 check-in.', 'This backup has 1 person, 1 check-in, 1 prescription and 1 photo.', 'This backup has 5 people, 12 check-ins, 3 prescriptions and 2 photos.'],
  ['Hindi', 'इस बैकअप में 1 व्यक्ति और 1 बातचीत है।', 'इस बैकअप में 1 व्यक्ति, 1 बातचीत, 1 पर्ची और 1 फ़ोटो है।', 'इस बैकअप में 5 लोग, 12 बातचीत, 3 पर्चियाँ और 2 फ़ोटो हैं।'],
  ['Hinglish', 'Is backup mein 1 vyakti aur 1 baatcheet hai.', 'Is backup mein 1 vyakti, 1 baatcheet, 1 parchi aur 1 photo hai.', 'Is backup mein 5 log, 12 baatcheet, 3 parchiyan aur 2 photo hain.'],
] as const)('counts one as one and many as many in %s', (lang, few, ones, many) => {
  expect(backupCopy.whatIsInside({ ...INSIDE, people: 1, checkins: 1 }, lang)).toBe(few);
  expect(backupCopy.whatIsInside({ ...INSIDE, people: 1, checkins: 1, prescriptions: 1, photos: 1 }, lang)).toBe(ones);
  expect(backupCopy.whatIsInside({ ...INSIDE, people: 5, checkins: 12, prescriptions: 3, photos: 2 }, lang)).toBe(many);
});

it("says why an account was not deleted in the words logging in uses, and nothing else's words", () => {
  for (const lang of ['English', 'Hindi', 'Hinglish'] as const) {
    for (const code of ['noSignal', 'logInAgain', 'deleteFailed'] as const) {
      expect(settingsCopy.deleteProblem(new AuthProblem(code), lang)).toBe(authProblemText(code, lang));
    }
    // Neither the server's words nor a problem about logging in says anything about deleting.
    for (const other of ['boom', new Error('SMTP exploded'), new AuthProblem('wrongCode')]) {
      expect(settingsCopy.deleteProblem(other, lang)).toBe(authProblemText('deleteFailed', lang));
    }
  }
});
