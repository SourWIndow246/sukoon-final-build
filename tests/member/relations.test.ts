/** @jest-environment node */
import { QUICK_RELATIONS } from '../../src/domain/memberForm';
import { relationLabel } from '../../src/i18n';
import { MORE_RELATIONS, genderOfRelation, isRelativeLink, relationBeside, storedRelation } from '../../src/member/relations';

describe('relationBeside', () => {
  it.each([
    ['Self', 'parent', 'Female', 'Mummy'],
    ['Self', 'child', 'Male', 'Son'],
    ['Self', 'partner', 'Female', 'Wife'],
    ['Papa', 'parent', 'Female', 'Dadi'],
    ['mother ', 'parent', 'Male', 'Nana'],
    ['Dada', 'parent', 'Male', 'Pardada'],
    ['Husband', 'parent', 'Female', 'Mother-in-law'],
    ['Brother', 'child', 'Female', 'Niece'],
  ] as const)('%s, %s, %s: %s', (relation, link, gender, expected) => {
    expect(relationBeside(relation, link, gender)).toBe(expected);
  });

  it('guesses nothing when it is not certain', () => {
    expect(relationBeside('Papa', 'sibling', 'Male')).toBe(''); // Chacha or Tau
    expect(relationBeside('Self', 'parent', 'Unspecified')).toBe('');
    expect(relationBeside('Self', 'parent', undefined)).toBe('');
    expect(relationBeside('Bua ji', 'child', 'Male')).toBe('');
    expect(relationBeside('constructor', 'child', 'Male')).toBe('');
  });

  it('only ever suggests a relation that has a label, and that agrees about the gender', () => {
    const known = [...QUICK_RELATIONS, ...MORE_RELATIONS];
    for (const base of ['Self', ...known]) {
      for (const link of ['parent', 'partner', 'sibling', 'child'] as const) {
        for (const gender of ['Female', 'Male'] as const) {
          const relation = relationBeside(base, link, gender);
          if (relation === '') continue;
          expect(known).toContain(relation);
          expect(relationLabel(relation, 'Hindi')).toMatch(/[ऀ-ॿ]/);
          if (relation !== 'Cousin') expect(genderOfRelation(relation)).toBe(gender);
        }
      }
    }
  });
});

it('knows the gender of every offered relation but Self and Cousin', () => {
  const unsaid = [...QUICK_RELATIONS, ...MORE_RELATIONS].filter((relation) => genderOfRelation(relation) === undefined);
  expect(unsaid).toEqual(['Self', 'Cousin']);
  expect(genderOfRelation('Bua ji')).toBeUndefined();
});

describe('a relation typed by hand', () => {
  it('is stored as the one on the chip when it is the same word, in each language', () => {
    for (const lang of ['English', 'Hindi', 'Hinglish'] as const) {
      for (const word of [...QUICK_RELATIONS, ...MORE_RELATIONS]) expect(storedRelation(relationLabel(word, lang), lang)).toBe(word);
    }
    expect(storedRelation(' दादी ', 'Hindi')).toBe('Dadi');
    expect(storedRelation('पिता', 'Hindi')).toBe('Father');
  });

  it('stays as typed when it is any other word', () => {
    for (const word of ['', 'दादी जी', 'Bua ji', 'constructor']) expect(storedRelation(word, 'Hindi')).toBe(word);
  });
});

it('takes only the four links the tree sends', () => {
  expect(['parent', 'partner', 'sibling', 'child', 'friend', undefined].map((l) => isRelativeLink(l))).toEqual([true, true, true, true, false, false]);
});
