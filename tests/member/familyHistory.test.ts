/** @jest-environment node */
// What runs in a family, worked out for one person's page: facts only, and always about the right person.

import { familyHistoryOf, hasFamilyHistory, historySentence } from '../../src/member/dashboard/familyHistory';
import { member } from '../db/fixtures';

const dada = member({ id: 'dada', name: 'Mohan', age: 85, passedAway: true, conditions: ['High BP'] });
const papa = member({ id: 'papa', name: 'Rajesh', age: 60, parentIds: ['dada'], conditions: ['Diabetes'], familyFlags: ['thyroid'] });
const mummy = member({ id: 'mummy', name: 'Meena', age: 58, conditions: ['Asthma'] });
const me = member({ id: 'me', name: 'Asha', age: 30, parentIds: ['papa', 'mummy'], familyFlags: ['diabetes', 'cancer'] });
const family = [me, mummy, papa, dada];

const linesFor = (id: string, members = family) =>
  familyHistoryOf(id, members).lines.map(({ condition, has, family: noted }) => [condition, has.map((m) => m.id), noted.map((m) => m.id)]);

it('keeps those who have it apart from those it is only noted for', () => {
  expect(linesFor('me')).toEqual(
    expect.arrayContaining([
      ['diabetes', ['papa'], []],
      ['thyroid', [], ['papa']],
      ['hypertension', ['dada'], []],
    ]),
  );
});

it('names the eldest first, and everybody once', () => {
  expect(familyHistoryOf('me', family).relatives.map((m) => m.id)).toEqual(['dada', 'papa']);
});

it('adds what the person’s own form says, unless a relative says it already', () => {
  expect(familyHistoryOf('me', family).alsoNoted).toEqual(['cancer']);
});

it('passes nothing between partners, nor from a step parent', () => {
  const withPartner = [{ ...mummy, partnerIds: ['papa'] }, papa, dada];
  expect(linesFor('mummy', withPartner)).toEqual([]);
  const step = [{ ...me, parentKinds: { papa: 'step' as const } }, papa, dada, mummy];
  expect(linesFor('me', step)).toEqual([]);
});

it('tells two people of the same name apart', () => {
  const other = member({ id: 'other', name: 'Rajesh', age: 40, conditions: ['Thyroid'] });
  const [line] = familyHistoryOf('me', [...family, other]).lines.filter((l) => l.condition === 'diabetes');
  expect(line.has.map((m) => m.id)).toEqual(['papa']);
});

it('has nothing to say about a person with nobody above and no notes', () => {
  expect(hasFamilyHistory(familyHistoryOf('dada', family))).toBe(false);
});

it('is said in the same words as the tree, in each language', () => {
  const line = { condition: 'diabetes', has: [papa, mummy], family: [] };
  expect(historySentence(line, 'English')).toBe('Diabetes is noted for Rajesh and Meena.');
  expect(historySentence(line, 'Hindi')).toContain('Rajesh');
  for (const lang of ['English', 'Hindi', 'Hinglish'] as const) {
    expect(historySentence(line, lang)).not.toMatch(/risk|chance|watch|ख़तरा|khatra/i);
  }
});
