/** @jest-environment node */
// Every word of the person page, the person form and prescriptions, in all three languages.

import type { Lang } from '../../src/domain/types';
import { personCopy } from '../../src/member/dashboard/personCopy';
import { formCopy } from '../../src/member/formCopy';
import { memberCopy } from '../../src/member/memberCopy';
import { prescriptionCopy } from '../../src/prescriptions/prescriptionCopy';
import { rxConsentBody, rxCopy, rxSetting, rxSettingHint } from '../../src/prescriptions/rxCopy';

const consent = (lang: Lang) => ({ body: rxConsentBody(lang), setting: rxSetting(lang), hint: rxSettingHint(lang) });
const COPIES = { personCopy, memberCopy, formCopy, prescriptionCopy, rxCopy, consent };
/** A name and a number to put in, neither of them a word of any language. */
const args = (key: string) => (key === 'beside' ? ['child', ['§']] : key === 'chatHint' ? ['§', false] : ['§', '§']);

function words(copy: object, at = ''): [string, string][] {
  return Object.entries(copy).flatMap(([key, value]): [string, string][] => {
    const here = at + key;
    if (typeof value === 'string') return [[here, value]];
    if (typeof value === 'function') return [[here, String((value as (...a: unknown[]) => unknown)(...args(key)))]];
    return words(value as object, `${here}.`);
  });
}

describe.each(Object.entries(COPIES))('%s', (_, copy) => {
  const [english, hindi, hinglish] = (['English', 'Hindi', 'Hinglish'] as const).map((lang) => words((copy as (l: Lang) => object)(lang)));

  it('is Devanagari in Hindi, but for the names AI and Groq, and Latin letters in the other two', () => {
    expect(hindi.filter(([, text]) => /[A-Za-z]/.test(text.replace(/\b(AI|Groq)\b/g, '')) || !/[ऀ-ॿ]/.test(text))).toEqual([]);
    expect([...english, ...hinglish].filter(([, text]) => /[ऀ-ॿ]/.test(text))).toEqual([]);
  });

  it('calls a check-in baatcheet, never a check-up, and never says what may happen', () => {
    // "जाँच लें" is only "please check".
    expect([...hindi, ...hinglish].filter(([, text]) => /जाँच(?! लें)(?!ते)|\bjaanch\b/i.test(text))).toEqual([]);
    const said = [...english, ...hindi, ...hinglish].filter(([, text]) => /\brisk|\bchance|watch (for|out)|ख़तरा|खतरा|khatra|early sign/i.test(text));
    expect(said).toEqual([]);
  });
});
