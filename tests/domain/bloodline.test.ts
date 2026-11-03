/** @jest-environment node */
// Family history across the whole bloodline: ancestors and siblings, their "runs in the family"
// flags and their own family-history conditions. A cousin, or a broken arm, is not family history.

import { bloodRelativeHistory, familyCondition, familyHistoryForAi } from '../../src/domain/family';
import { member } from '../db/fixtures';

describe('familyCondition', () => {
  it.each([
    ['Diabetes', 'diabetes'],
    ['sugar', 'diabetes'],
    ['BP', 'hypertension'],
    ['High BP', 'hypertension'],
    ['high blood pressure', 'hypertension'],
    ['Hypertension', 'hypertension'],
    ['heart problem', 'heart disease'],
    ['Thyroid', 'thyroid'],
    ['cancer', 'cancer'],
    ['Mental health', 'mental health'],
  ])('reads %p as %p', (raw, condition) => {
    expect(familyCondition(raw)).toBe(condition);
  });

  it.each(['Broken arm', 'Asthma', '', 'cold'])('does not count %p', (raw) => {
    expect(familyCondition(raw)).toBeNull();
  });
});

describe('bloodRelativeHistory', () => {
  const dadaji = member({ id: 'dadaji', name: 'Ram', relation: 'Dadaji', conditions: ['Sugar', 'Broken arm'] });
  const dadi = member({ id: 'dadi', name: 'Kamla', relation: 'Dadi', familyFlags: ['thyroid'] });
  const papa = member({ id: 'papa', name: 'Mohan', relation: 'Papa', parentIds: ['dadaji', 'dadi'] });
  const chacha = member({ id: 'chacha', name: 'Suresh', relation: '', parentIds: ['dadaji'], conditions: ['High BP'] });
  const cousin = member({ id: 'cousin', name: 'Ravi', relation: 'Cousin', parentIds: ['chacha'], conditions: ['Diabetes'] });
  const me = member({ id: 'me', name: 'Aarav', relation: 'Me', parentIds: ['papa'], conditions: ['Diabetes'] });
  const family = [dadaji, dadi, papa, chacha, cousin, me];

  it("lists a grandparent's condition and flag, through a parent", () => {
    expect(bloodRelativeHistory('papa', family)).toEqual(
      expect.arrayContaining([
        { condition: 'diabetes', relative: 'Ram', relation: 'Dadaji' },
        { condition: 'thyroid', relative: 'Kamla', relation: 'Dadi' },
      ]),
    );
  });

  it('lists a sibling who shares one parent, as "sibling" when no relation is set', () => {
    expect(bloodRelativeHistory('papa', family)).toContainEqual({ condition: 'hypertension', relative: 'Suresh', relation: 'sibling' });
  });

  it('leaves out cousins, the member themself, and conditions that are not family history', () => {
    const history = bloodRelativeHistory('papa', family);
    expect(history.map((h) => h.relative)).not.toContain('Ravi');
    expect(history.map((h) => h.relative)).not.toContain('Mohan');
    expect(history.map((h) => h.condition)).not.toContain('broken arm');
  });

  it('reaches grandparents from a grandchild', () => {
    expect(bloodRelativeHistory('me', family).map((h) => h.relative)).toEqual(expect.arrayContaining(['Ram', 'Kamla']));
  });

  it('does not hang or repeat on a tree that loops, or where a sibling is also listed as a parent', () => {
    const a = member({ id: 'a', name: 'A', parentIds: ['b'], conditions: ['Diabetes'] });
    const b = member({ id: 'b', name: 'B', parentIds: ['a'], conditions: ['Diabetes'] });
    const c = member({ id: 'c', name: 'C', parentIds: ['a', 'b'] });
    const history = bloodRelativeHistory('c', [a, b, c]);
    expect(history.filter((h) => h.relative === 'A')).toHaveLength(1);
    expect(history.filter((h) => h.relative === 'B')).toHaveLength(1);
  });
});

describe('familyHistoryForAi', () => {
  it('names relations, never names, one line per condition', () => {
    const history = [
      { condition: 'diabetes', relative: 'Ram', relation: 'Dadaji' },
      { condition: 'diabetes', relative: 'Suresh', relation: 'sibling' },
      { condition: 'thyroid', relative: 'Kamla', relation: 'Dadi' },
    ];
    expect(familyHistoryForAi(history)).toEqual(['diabetes (Dadaji, sibling)', 'thyroid (Dadi)']);
  });

  it('never lets a name through a relation that holds it', () => {
    const history = [{ condition: 'diabetes', relative: 'Ram', relation: 'Ram (Dadaji)' }];
    expect(familyHistoryForAi(history).join(' ')).not.toMatch(/ram/i);
  });
});
