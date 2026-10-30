// Which cards the result shows, and in what order. The words inside them are the engine's own,
// handed through untouched; only the card titles and the red "What to take along" list are the
// screen's.

import { resultSections } from '../../src/result/resultSections';
import { suggestion } from '../db/fixtures';

const titles = (light: Parameters<typeof suggestion>[0], overrides = {}) =>
  resultSections(suggestion(light, overrides)).map((section) => section.title);

describe('resultSections', () => {
  it('gives green the home-care card first, then what to watch', () => {
    expect(titles('green', { howToWatch: [] })).toEqual(['Why', 'What to do at home', 'Watch for', 'Who to see']);
  });

  it('gives yellow what to watch, how to watch it, and who to see', () => {
    expect(titles('yellow')).toEqual(['Why', 'What to do', 'Watch for', 'How to watch', 'Who to see']);
  });

  it('gives red the list of what to take along, right after what to do', () => {
    expect(titles('red', { howToWatch: [] })).toEqual([
      'Why',
      'What to do',
      'What to take along',
      'Watch for',
      'Who to see',
    ]);
  });

  it('leaves out "How to watch" when the engine gave nothing to watch by', () => {
    expect(titles('yellow', { howToWatch: [] })).not.toContain('How to watch');
  });

  it('leaves out a card whose words are empty, so no empty card is ever drawn', () => {
    expect(titles('green', { reasons: [], doctor: '', howToWatch: [] })).toEqual(['What to do at home', 'Watch for']);
  });

  it('hands the engine words through exactly as given', () => {
    const given = suggestion('yellow', {
      reasons: ['First reason', 'Second reason'],
      doNow: ['Do this', 'Then that'],
      watchFor: ['Watch this'],
      howToWatch: ['Check it every 4 hours'],
      doctor: "Children's doctor",
    });

    const items = Object.fromEntries(resultSections(given).map((section) => [section.title, section.items]));

    expect(items).toEqual({
      Why: ['First reason', 'Second reason'],
      'What to do': ['Do this', 'Then that'],
      'Watch for': ['Watch this'],
      'How to watch': ['Check it every 4 hours'],
      'Who to see': ["Children's doctor"],
    });
  });

  it('says what to take along in the screen’s own three short lines, for red only', () => {
    const red = resultSections(suggestion('red')).find((section) => section.title === 'What to take along');
    expect(red?.items).toEqual(['Your medicine list', 'Any reports you have', 'Someone to go with you']);

    for (const light of ['green', 'yellow'] as const) {
      expect(titles(light)).not.toContain('What to take along');
    }
  });

  it('shows who to see as a plain line, and the rest as bullets', () => {
    const sections = resultSections(suggestion('yellow'));
    expect(sections.find((section) => section.title === 'Who to see')?.bullets).toBe(false);
    for (const section of sections.filter((s) => s.title !== 'Who to see')) expect(section.bullets).toBe(true);
  });
});
