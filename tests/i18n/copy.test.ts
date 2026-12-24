// Every copy table that speaks three languages, checked the same way: no words missing, Hindi in
// Devanagari, Hinglish in Roman letters, and the same numbers in all three.

import * as careCopy from '../../src/domain/careCopy';
import { ageText, formatDate } from '../../src/domain/dateText';
import { lightHeadline, lightLabel } from '../../src/domain/lightWords';
import { questionBanks } from '../../src/domain/questions';
import { timeAgo } from '../../src/domain/timeAgo';
import type { Lang, Light } from '../../src/domain/types';
import * as doctorCopy from '../../src/result/doctorCopy';
import * as resultCopy from '../../src/result/resultCopy';
import * as voiceCopy from '../../src/voice/voiceCopy';

const DEVANAGARI = /[ऀ-ॿ]/;
const LIGHTS: Light[] = ['green', 'yellow', 'red'];
/** Names and units that stay as they are inside Hindi. */
const LATIN_IN_HINDI = /Google|Android|text-to-speech|Maps|°C|112|\bX\b/g;

const NOW = new Date(2026, 9, 29, 12);
const DAY = new Date(2026, 9, 12, 12);
const HOT = { tempC: 41, feelsLikeC: 44, humidity: 30, at: '2026-10-29T06:30:00.000Z' };
const LAST = { endedAt: DAY.toISOString(), complaint: '39' };

/** Every string in a value: a line, a list of lines, or a result. */
function linesOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(linesOf);
  if (typeof value === 'object' && value !== null) return Object.entries(value).flatMap(([key, v]) => (key === 'light' ? [] : linesOf(v)));
  return [];
}

type Say = (lang: Lang) => unknown;
/** The functions of a copy file that take the language and nothing else. */
const byLang = (file: Record<string, unknown>, skip: string[] = []): [string, Say][] =>
  Object.entries(file).filter((entry): entry is [string, Say] => typeof entry[1] === 'function' && !skip.includes(entry[0]));

const COPY: [string, Say][] = [
  ...byLang(careCopy, ['openingMessage', 'weatherLine', 'prescriptionLine', 'closingMessage', 'practiceResult', 'emergencyResult']),
  ...byLang(resultCopy, ['doTitle', 'resultFor']),
  ...byLang(doctorCopy, ['verdictLabel', 'doctorSaid', 'historyDoctorLine']),
  ...byLang(voiceCopy, ['noVoiceLine']),
  ['openingMessage', (lang) => careCopy.openingMessage('X', undefined, NOW, lang)],
  ['openingMessage, recalling', (lang) => careCopy.openingMessage('X', LAST, NOW, lang)],
  ['weatherLine', (lang) => careCopy.weatherLine(HOT, lang)],
  ['emergencyResult', (lang) => careCopy.emergencyResult(lang)],
  ['resultFor', (lang) => resultCopy.resultFor('X', lang)],
  ['noVoiceLine', (lang) => [voiceCopy.noVoiceLine('hi-IN', lang), voiceCopy.noVoiceLine('en-IN', lang)]],
  ['questions', (lang) => questionBanks[lang]],
  ['dates', (lang) => [formatDate(DAY, lang), timeAgo(DAY, NOW, lang), ageText(62, lang)]],
  ...LIGHTS.flatMap((light): [string, Say][] => [
    [`${light}: label, headline, closing line`, (lang) => [lightLabel(light, lang), lightHeadline(light, lang), careCopy.closingMessage(light, lang)]],
    [`${light}: result`, (lang) => [careCopy.practiceResult(light, lang, { kind: 'Child' }), resultCopy.doTitle(light, lang)]],
  ]),
  ...doctorCopy.VERDICTS.map((verdict): [string, Say] => [
    `doctor: ${verdict}`,
    (lang) => [doctorCopy.verdictLabel(verdict, lang), doctorCopy.doctorSaid(verdict, lang), doctorCopy.historyDoctorLine(verdict, lang)],
  ]),
];

describe.each(COPY)('%s', (_name, words) => {
  const [en, hi, hing] = (['English', 'Hindi', 'Hinglish'] as const).map((lang) => linesOf(words(lang)));

  it('has every line in all three languages', () => {
    expect(en.length).toBeGreaterThan(0);
    expect([hi.length, hing.length]).toEqual([en.length, en.length]);
    for (const line of [...en, ...hi, ...hing]) expect(line.trim()).not.toBe('');
  });

  it('writes Hindi in Devanagari, and English and Hinglish without it', () => {
    for (const line of hi) {
      expect(line).toMatch(DEVANAGARI);
      expect(line.replace(LATIN_IN_HINDI, '')).not.toMatch(/[a-z]/i);
    }
    for (const line of [...en, ...hing]) expect(line).not.toMatch(DEVANAGARI);
  });

  it('gives the same numbers in all three', () => {
    const numbers = (lines: string[]) => lines.map((line) => (line.match(/\d+/g) ?? []).sort());
    expect(numbers(hi)).toEqual(numbers(en));
    expect(numbers(hing)).toEqual(numbers(en));
  });
});
