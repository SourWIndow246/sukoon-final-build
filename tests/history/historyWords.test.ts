// The words of History in three languages, and how a list of check-ins becomes days along the vine.

import type { Lang } from '../../src/domain/types';
import { colourFilters } from '../../src/history/filters';
import * as copy from '../../src/history/historyCopy';
import { historyRows } from '../../src/history/historyRows';
import type { HistoryItem } from '../../src/history/loadHistory';
import { member } from '../db/fixtures';

const LANGS: Lang[] = ['English', 'Hindi', 'Hinglish'];

/** Every line History can say, by name, with stand-ins for the names and lights that go into some. */
function lines(lang: Lang): Record<string, string> {
  const { filterLine, kindTag, kindSpoken, ...plain } = copy;
  return {
    ...Object.fromEntries(Object.entries(plain).map(([name, words]) => [name, words(lang)])),
    'filterLine, both': filterLine('1', '2', lang) ?? '',
    'filterLine, person': filterLine('1', null, lang) ?? '',
    'filterLine, light': filterLine(null, '2', lang) ?? '',
    'kindTag, practice': kindTag(true, lang),
    'kindSpoken, practice': kindSpoken(true, lang),
    'kindSpoken, AI': kindSpoken(false, lang).replace('AI', ''),
    filters: colourFilters(lang).map((filter) => filter.label).join(' '),
  };
}

describe('History copy', () => {
  it.each(Object.keys(lines('English')))('%s is there in all three, each in its own letters', (name) => {
    const [en, hi, hing] = LANGS.map((lang) => lines(lang)[name]);
    for (const line of [en, hi, hing]) expect(line.trim()).not.toBe('');
    expect(hi).toMatch(/[ऀ-ॿ]/);
    expect(hi).not.toMatch(/[a-z]/i);
    expect(en + hing).not.toMatch(/[ऀ-ॿ]/);
  });

  it('never calls a check-in a medical test', () => {
    for (const lang of LANGS) expect(Object.values(lines(lang)).join(' ')).not.toMatch(/जाँच|jaanch/i);
  });

  it('speaks of the list, not of how the person is now', () => {
    expect(copy.filterLine('Papa', 'Urgent', 'English')).toBe('Showing check-ins for Papa with the result “Urgent”');
    expect(copy.filterLine('पापा', 'तुरंत मदद की ज़रूरत', 'Hindi')).toBe('दिखा रहे हैं: पापा की बातचीत, नतीजा “तुरंत मदद की ज़रूरत”');
    expect(copy.filterLine('Papa', null, 'Hinglish')).toBe('Dikha rahe hain: Papa ki baatcheet');
    // चुनाव is an election to most readers.
    expect(copy.nothingMatches('Hindi')).not.toContain('चुनाव');
  });

  it('says nothing about a filter when there is none', () => {
    for (const lang of LANGS) expect(copy.filterLine(null, null, lang)).toBeNull();
  });
});

describe('the days along the vine', () => {
  const NOW = new Date(2026, 11, 24, 18);
  const papa = member({ id: 'papa', name: 'Papa' });
  const item = (id: string, startedAt: Date): HistoryItem => ({
    member: papa,
    checkin: {
      id, memberId: 'papa', startedAt: startedAt.toISOString(), endedAt: null, complaint: '', light: null,
      triageSuggestion: null, practice: false, weather: null, doctorFeedback: null,
    },
  });
  const items = [
    item('a', new Date(2026, 11, 24, 9)),
    item('b', new Date(2026, 11, 23, 23, 50)),
    item('c', new Date(2026, 11, 23, 0, 10)),
    item('d', new Date(2026, 11, 9, 12)),
  ];

  it('puts each check-in under its own day by the phone’s clock, even just before and after midnight', () => {
    const rows = historyRows(items, NOW, 'English', true);
    expect(rows.map((row) => (row.kind === 'day' ? row.title : row.key))).toEqual(['Today', 'a', 'Yesterday', 'b', 'c', '9 Dec 2026', 'd']);
    expect(new Set(rows.map((row) => row.key)).size).toBe(rows.length);
  });

  it.each([
    ['Hindi', ['आज / 24 दिसंबर 2026', 'कल / 23 दिसंबर 2026', '9 दिसंबर 2026 / 15 दिन पहले']],
    ['Hinglish', ['Aaj / 24 Dec 2026', 'Kal / 23 Dec 2026', '9 Dec 2026 / 15 din pehle']],
  ] as [Lang, string[]][])('names the days in %s', (lang, days) => {
    const rows = historyRows(items, NOW, lang, true);
    expect(rows.flatMap((row) => (row.kind === 'day' ? [`${row.title} / ${row.note}`] : []))).toEqual(days);
  });

  it('ends the vine at the oldest check-in, and only once there are no more to come', () => {
    const ends = (all: boolean) => historyRows(items, NOW, 'English', all).map((row) => row.kind === 'checkin' && row.last);
    expect(ends(true).filter(Boolean)).toHaveLength(1);
    expect(ends(true)[6]).toBe(true);
    expect(ends(false).filter(Boolean)).toHaveLength(0);
  });
});
