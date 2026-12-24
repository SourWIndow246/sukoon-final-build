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
    ['High sugar', 'diabetes'],
    ['Type 2 diabetes', 'diabetes'],
    ['Type-2 Diabetes', 'diabetes'],
    ['sugar ki bimari', 'diabetes'],
    ['madhumeh', 'diabetes'],
    ['शुगर', 'diabetes'],
    ['डायबिटीज़', 'diabetes'],
    ['डायबिटीज', 'diabetes'], // without the dot under the letter
    ['डायबिटी\u095B', 'diabetes'], // the dot as part of the letter
    ['मधुमेह', 'diabetes'],
    ['B.P.', 'hypertension'],
    ['BP problem', 'hypertension'],
    ['बीपी', 'hypertension'],
    ['हाई बीपी', 'hypertension'],
    ['ब्लड प्रेशर', 'hypertension'],
    ['Heart attack', 'heart disease'],
    ['dil ki bimari', 'heart disease'],
    ['दिल की बीमारी', 'heart disease'],
    ['Hypothyroidism', 'thyroid'],
    ['थायराइड', 'thyroid'],
    ['थायरॉइड', 'thyroid'],
    ['Cancer (breast)', 'cancer'],
    ['कैंसर', 'cancer'],
  ])('reads %p as %p', (raw, condition) => {
    expect(familyCondition(raw)).toBe(condition);
  });

  it.each([
    'Broken arm', 'Asthma', '', 'cold', 'constructor',
    // Close to a condition, but not the person's own condition: these must never match.
    'low BP', 'BP low', 'लो बीपी', 'low sugar', 'BP normal', 'no diabetes', 'Not diabetic', 'pre-diabetes', 'prediabetes',
    'mother had cancer', 'sugar nahi hai', 'शुगर नहीं है', 'heartburn',
    // Left out on purpose: one person's own words would become a note on their relatives' pages.
    'depression', 'anxiety', 'डिप्रेशन',
  ])('does not count %p', (raw) => {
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
        { condition: 'diabetes', relative: 'Ram', relation: 'Dadaji', kin: 'parent' },
        { condition: 'thyroid', relative: 'Kamla', relation: 'Dadi', kin: 'parent' },
      ]),
    );
  });

  it('lists a sibling who shares one parent, as "sibling" when no relation is set', () => {
    expect(bloodRelativeHistory('papa', family)).toContainEqual({ condition: 'hypertension', relative: 'Suresh', relation: 'sibling', kin: 'sibling' });
  });

  it('leaves out cousins, the member themself, and conditions that are not family history', () => {
    const history = bloodRelativeHistory('papa', family);
    expect(history.map((h) => h.relative)).not.toContain('Ravi');
    expect(history.map((h) => h.relative)).not.toContain('Mohan');
    expect(history.map((h) => h.condition)).not.toContain('broken arm');
  });

  it('reaches grandparents from a grandchild, and knows they are grandparents', () => {
    const history = bloodRelativeHistory('me', family);
    expect(history.filter((h) => h.relative === 'Ram' || h.relative === 'Kamla').every((h) => h.kin === 'grandparent')).toBe(true);
    expect(history.map((h) => h.relative)).toEqual(expect.arrayContaining(['Ram', 'Kamla']));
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

describe('bloodRelativeHistory and step families', () => {
  const papa = member({ id: 'papa', name: 'Mohan', conditions: ['Diabetes'] });
  const mummy = member({ id: 'mummy', name: 'Asha', conditions: ['Thyroid'], partnerIds: ['ravi'] });
  const ravi = member({ id: 'ravi', name: 'Ravi', conditions: ['High BP'], partnerIds: ['mummy'] });
  const me = member({ id: 'me', name: 'Aarav', parentIds: ['papa', 'mummy', 'ravi'], parentKinds: { papa: 'birth', mummy: 'birth', ravi: 'step' } });
  // Ravi's own daughter: she and Aarav share only a step parent, so they are not blood relatives.
  const stepSister = member({ id: 'step', name: 'Tara', parentIds: ['ravi'], conditions: ['Cancer'] });
  const halfSister = member({ id: 'half', name: 'Mira', parentIds: ['mummy', 'ravi'], conditions: ['Heart problem'] });
  const names = (id: string) => bloodRelativeHistory(id, [papa, mummy, ravi, me, stepSister, halfSister]).map((n) => n.relative);

  it('leaves out a step parent, a step sister and a partner', () => {
    expect(names('me')).toEqual(['Mohan', 'Asha', 'Mira']);
    expect(names('step')).toEqual(['Ravi', 'Mira']);
    expect(names('mummy')).toEqual([]);
  });

  it('still counts someone who has died', () => {
    const history = bloodRelativeHistory('me', [{ ...papa, passedAway: true }, me]);
    expect(history.map((n) => n.relative)).toEqual(['Mohan']);
  });
});

describe('familyHistoryForAi', () => {
  const note = (condition: string, relative: string, relation: string, kin: 'parent' | 'grandparent' | 'great-grandparent' | 'sibling') => ({
    condition,
    relative,
    relation,
    kin,
  });

  it('says how each relative is related by the tree, one line per condition', () => {
    const history = [
      note('diabetes', 'Ram', 'Grandfather', 'parent'),
      note('diabetes', 'Suresh', '', 'sibling'),
      note('thyroid', 'Kamla', 'Grandmother', 'parent'),
    ];
    expect(familyHistoryForAi(history)).toEqual(['diabetes (parent, sibling)', 'thyroid (parent)']);
  });

  it('never sends a name or the relation as the family typed it', () => {
    const history = [note('diabetes', 'Kamla', 'Sunita ki saas', 'parent')];
    const text = familyHistoryForAi(history).join(' ');
    expect(text).not.toMatch(/kamla|sunita|saas/i);
  });
});
