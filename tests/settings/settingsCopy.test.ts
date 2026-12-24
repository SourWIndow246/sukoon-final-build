// Every line of Settings and of backing up, in all three languages: none missing, Hindi in Devanagari,
// Hinglish in Roman letters, and the same numbers in each. The word people are asked to type is one
// that is accepted.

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

const COPY: [string, Say][] = [
  ...byLang(settingsCopy, ['lookName', 'onOff', 'deleteProblem']),
  ...byLang(backupCopy, ['whatIsInside', 'isRestoreWord', 'backupFileName']),
  ...(['dark', 'light', 'system'] as const).map((mode): [string, Say] => [`look: ${mode}`, (lang) => settingsCopy.lookName(mode, lang)]),
  ['on', (lang) => settingsCopy.onOff(true, lang)],
  ['off', (lang) => settingsCopy.onOff(false, lang)],
  ['whatIsInside', (lang) => backupCopy.whatIsInside({ people: 5, checkins: 12, ai: false }, lang)],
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

it('counts one person as one', () => {
  expect(backupCopy.whatIsInside({ people: 1, checkins: 1, ai: false }, 'English')).toBe('This backup has 1 person and 1 check-in.');
});

it("says the session's own reasons for not deleting in the app's language", () => {
  const signal = new Error("Couldn't reach the server. Check your internet and try again.");
  expect(settingsCopy.deleteProblem(signal, 'Hindi')).toMatch(/इंटरनेट/);
  expect(settingsCopy.deleteProblem(signal, 'English')).toBe(signal.message);
  expect(settingsCopy.deleteProblem(new Error('Please log out and sign in again, then delete your account.'), 'Hinglish')).toMatch(/sign in/);
  expect(settingsCopy.deleteProblem('boom', 'English')).toMatch(/Please try again/);
});
