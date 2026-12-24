import {
  aboutLine, conditionsIn, healthSentences, historyLost, linkSentences, listSections, shapeOf, traceCondition, tracedSentence, treePeople,
} from '../../src/family/facts';
import { isRemoveWord, names, treeCopy } from '../../src/family/treeCopy';
import type { Lang, Member } from '../../src/domain/types';
import { member } from '../db/fixtures';

const FAMILY: Member[] = [
  member({ id: 'savitri', name: 'Savitri', age: 88, passedAway: true, relation: 'Pardadi', conditions: ['Diabetes'] }),
  member({ id: 'vinod', name: 'Vinod', age: 78, relation: 'Dada', conditions: ['Sugar'], parentIds: ['savitri'], partnerIds: ['kamla'] }),
  member({ id: 'kamla', name: 'Kamla', age: 74, relation: 'Dadi', familyFlags: ['thyroid'], partnerIds: ['vinod'] }),
  member({ id: 'rajesh', name: 'Rajesh', age: 52, relation: 'Papa', parentIds: ['vinod', 'kamla'] }),
  member({ id: 'meena', name: 'Meena', age: 48, relation: 'Mummy' }),
  member({ id: 'tara', name: 'Tara', age: 9, relation: 'Sister', parentIds: ['rajesh', 'meena'] }),
  member({ id: 'isha', name: 'Isha', age: 21, relation: 'Self', parentIds: ['rajesh', 'meena'] }),
  member({ id: 'neha', name: 'Neha', age: 30, relation: 'Friend' }),
];
const by = (id: string) => FAMILY.find((m) => m.id === id) as Member;

describe('names in a sentence', () => {
  test('are joined the way each language does, and a long list is counted', () => {
    expect(names(['A'], 'English')).toBe('A');
    expect(names(['A', 'B', 'C'], 'English')).toBe('A, B and C');
    expect(names(['A', 'B', 'C'], 'Hindi')).toBe('A, B और C');
    expect(names(['A', 'B', 'C', 'D', 'E', 'F'], 'English', 4)).toBe('A, B, C and 3 more');
  });
});

describe('links as sentences', () => {
  test('say only what was written down', () => {
    expect(linkSentences(by('isha'), FAMILY, 'English')).toEqual(['Child of Rajesh and Meena', 'Brothers and sisters: Tara']);
    expect(linkSentences(by('vinod'), FAMILY, 'English')).toEqual(['Child of Savitri', 'Partner: Kamla', 'Parent of Rajesh']);
    // They share children, but nobody said they are partners.
    expect(linkSentences(by('rajesh'), FAMILY, 'English')).toEqual(['Child of Vinod and Kamla', 'Parent of Tara and Isha, with Meena']);
    expect(linkSentences(by('neha'), FAMILY, 'English')).toEqual(['Not linked to anyone yet']);
  });

  test('a step parent is called that', () => {
    const kid = member({ id: 'kid', name: 'Kid', parentIds: ['kamla'], parentKinds: { kamla: 'step' } });
    expect(linkSentences(kid, [...FAMILY, kid], 'English')).toEqual(['Step or adoptive parent: Kamla', 'Brothers and sisters: Rajesh']);
  });

  test('health keeps "has" and "in the family" apart', () => {
    expect(healthSentences(by('vinod'), 'English')).toEqual(['Has Sugar']);
    expect(healthSentences(by('kamla'), 'English')).toEqual(['Noted in their family: Thyroid']);
    expect(healthSentences(by('meena'), 'English')).toEqual([]);
  });

  test('the line under a name', () => {
    expect(aboutLine(by('isha'), true, 'English')).toBe('You, 21 years');
    expect(aboutLine(by('savitri'), false, 'English')).toBe('Pardadi, In our memory');
    expect(aboutLine(by('kamla'), false, 'Hindi')).toBe('दादी, 74 साल');
  });
});

describe('a condition', () => {
  test('only conditions somebody has or noted are offered', () => {
    expect(conditionsIn(FAMILY)).toEqual(['diabetes', 'thyroid']);
  });

  test('is told as fact, eldest first', () => {
    const traced = traceCondition(treePeople(FAMILY), 'diabetes');
    expect(tracedSentence(traced, FAMILY, 'English')).toBe('Diabetes is noted for Savitri and Vinod. It is in the family of Rajesh, Isha and Tara.');
    expect(tracedSentence(traceCondition(treePeople(FAMILY), 'thyroid'), FAMILY, 'English')).toBe('Thyroid is in the family of Kamla.');
  });
});

describe('the list', () => {
  test('goes by generation from you, eldest first, and ends with who is not linked', () => {
    const sections = listSections(FAMILY, 'isha', 'English');
    expect(sections.map((s) => [s.title, s.data.map((m) => m.name)])).toEqual([
      ['Great-grandparents’ generation', ['Savitri']],
      ['Grandparents’ generation', ['Vinod', 'Kamla']],
      ['Parents’ generation', ['Rajesh', 'Meena']],
      ['Your generation', ['Tara', 'Isha']],
      ['Not linked yet', ['Neha']],
    ]);
  });

  test('without a "you" it counts from the eldest', () => {
    expect(listSections(FAMILY, null, 'English').map((s) => s.title)).toEqual([
      'Eldest generation', 'Generation 2', 'Generation 3', 'Youngest generation', 'Not linked yet',
    ]);
  });

  test('a family that is not joined to yours has its own heading, and nobody is left out', () => {
    const more = [...FAMILY, member({ id: 'x', name: 'Xavier' }), member({ id: 'y', name: 'Yusuf', parentIds: ['x'] })];
    const sections = listSections(more, 'isha', 'English');
    expect(sections.map((s) => s.title)).toContain('Xavier’s family');
    expect(sections.flatMap((s) => s.data)).toHaveLength(more.length);
  });

  test('one person alone is the family', () => {
    expect(listSections([by('neha')], null, 'English').map((s) => s.title)).toEqual(['Our family']);
  });
});

describe('taking someone out', () => {
  test('says whose family history gets shorter', () => {
    expect(historyLost('rajesh', FAMILY)).toEqual([
      { id: 'tara', name: 'Tara', relatives: ['Vinod', 'Kamla', 'Savitri'] },
      { id: 'isha', name: 'Isha', relatives: ['Vinod', 'Kamla', 'Savitri'] },
    ]);
    expect(historyLost('neha', FAMILY)).toEqual([]);
  });

  test('the word can be typed in the language of the app, or in English', () => {
    expect(isRemoveWord(' delete ', 'Hindi')).toBe(true);
    expect(isRemoveWord('हटाएं', 'Hindi')).toBe(true);
    expect(isRemoveWord('Hatao', 'Hinglish')).toBe(true);
    expect(isRemoveWord('hatao', 'English')).toBe(false);
    expect(isRemoveWord('', 'Hindi')).toBe(false);
  });
});

describe('the shape of the family', () => {
  test('changes with links and people only', () => {
    const shape = shapeOf(FAMILY);
    expect(shapeOf(FAMILY.map((m) => ({ ...m, name: `${m.name} ji`, age: m.age + 1 })))).toBe(shape);
    expect(shapeOf(FAMILY.slice(1))).not.toBe(shape);
    expect(shapeOf(FAMILY.map((m) => (m.id === 'neha' ? { ...m, parentIds: ['kamla'] } : m)))).not.toBe(shape);
  });

  test('brothers and sisters are ordered by when they were born', () => {
    const people = new Map(treePeople(FAMILY).map((p) => [p.id, p.bornOrder]));
    expect(people.get('isha')!).toBeLessThan(people.get('tara')!);
    expect(people.get('savitri')).toBeUndefined();
    const dated = treePeople([member({ id: 'a', passedAway: true, bornOn: '1940-03' })]);
    expect(dated[0].bornOrder).toBeCloseTo(1940 + 2 / 12);
  });
});

describe('words', () => {
  const LANGS: Lang[] = ['English', 'Hindi', 'Hinglish'];
  const sample = (lang: Lang) => {
    const w = treeCopy(lang);
    return Object.entries(w).flatMap(([key, value]) => {
      if (typeof value === 'string') return [[key, value]];
      const call: Record<string, () => string> = {
        size: () => w.size(3, 2), alone: () => w.alone('X'), noted: () => w.noted('C', ['X'], ['X']), lit: () => w.lit('X'),
        childOf: () => w.childOf(['X']), stepChildOf: () => w.stepChildOf(['X']), partner: () => w.partner(['X']), siblings: () => w.siblings(['X']),
        parentOf: () => w.parentOf(['X'], ['X']), stepParentOf: () => w.stepParentOf(['X']), has: () => w.has(['C']), familyHas: () => w.familyHas(['C']),
        generation: () => [-4, -3, -2, -1, 0, 1, 2, 3].map(w.generation).join(' '), nth: () => [0, 1].map((n) => w.nth(n, false)).join(' ') + w.nth(3, true),
        familyOf: () => w.familyOf('X'), addFor: () => w.addFor('C', 'X'), removeTitle: () => w.removeTitle('X'), removeWhat: () => w.removeWhat(2, 1),
        historyLost: () => w.historyLost('X', ['X']), kept: () => w.kept('X'), removed: () => w.removed('X'), removeFailed: () => w.removeFailed('X'),
      };
      return [[key, call[key]()]];
    });
  };

  test.each(LANGS)('nothing is missing, or in the wrong script, in %s', (lang) => {
    for (const [key, text] of sample(lang)) {
      expect(`${key}: ${text}`).not.toMatch(/undefined|NaN|: $/);
      if (lang === 'Hindi') expect(`${key}: ${text.replace(/\b[XC]\b/g, '')}`).not.toMatch(/: .*[A-Za-z]/);
      else expect(text).not.toMatch(/[\u0900-\u097F]/);
    }
  });

  test('never speak of what may happen', () => {
    for (const lang of LANGS) for (const [, text] of sample(lang)) expect(text).not.toMatch(/\brisk|chance|watch|likely|khatra|खतरा/i);
  });
});
