/** @jest-environment node */
import { toMember, validateBasics } from '../../src/domain/memberForm';
import type { Member } from '../../src/domain/types';
import { BLANK_AGE, ageEntryOf, ageFields, birthLeftOut, type AgeEntry } from '../../src/member/age';
import { withPending } from '../../src/member/drafts';
import { facesFor } from '../../src/member/faces';
import { inLikelyOrder, matching, parentOfParent } from '../../src/member/people';
import { likelyRelations, linksBeside, openParentKinds } from '../../src/member/start';
import { FACES } from '../../src/ui/faces';
import { member } from '../db/fixtures';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'new' }));

const now = new Date(2026, 11, 24, 12);
const deps = { newId: () => 'new', now: () => now.toISOString() };
const age = (entry: Partial<AgeEntry>, passedAway = false) => ageFields({ ...BLANK_AGE, ...entry }, passedAway);
const errors = (entry: Partial<AgeEntry>, passedAway = false) =>
  Object.keys(validateBasics({ name: 'Asha', passedAway, ...age(entry, passedAway) }, { now }));

describe('how old somebody is', () => {
  it('is years, months for a baby, or as much of a birth date as is known', () => {
    expect(age({ years: '62' })).toEqual({ age: 62, bornOn: null });
    expect(age({ mode: 'months', months: '4' })).toEqual({ ageMonths: 4, bornOn: null });
    expect(age({ mode: 'birth', year: '1961' })).toEqual({ bornOn: '1961' });
    expect(age({ mode: 'birth', year: '1961', month: '5' })).toEqual({ bornOn: '1961-05' });
    expect(age({ mode: 'birth', year: '1961', month: '5', day: '9' })).toEqual({ bornOn: '1961-05-09' });
  });

  it('asks for the one that was chosen when it is empty or wrong', () => {
    expect(errors({})).toEqual(['age']);
    expect(errors({ mode: 'months' })).toEqual(['ageMonths']);
    expect(errors({ mode: 'months', months: '30' })).toEqual(['ageMonths']);
    expect(errors({ mode: 'birth' })).toEqual(['bornOn']);
    expect(errors({ mode: 'birth', year: '1961', day: '9' })).toEqual(['bornOn']);
    expect(errors({ mode: 'birth', year: '2026', month: '2', day: '31' })).toEqual(['bornOn']);
    expect(errors({ mode: 'birth', year: '2027' })).toEqual(['bornOn']);
  });

  it('asks for nothing about someone who has died, but still refuses what cannot be', () => {
    for (const mode of ['years', 'months', 'birth'] as const) expect(errors({ mode }, true)).toEqual([]);
    expect(errors({ years: '150' }, true)).toEqual(['age']);
    expect(age({ mode: 'birth', year: '1931', years: '88' }, true)).toEqual({ age: 88, bornOn: '1931' });
  });

  it('keeps a birth date beside years or months that agree with it, and says when it will not', () => {
    const today = '2026-12-24';
    const born = { ...BLANK_AGE, day: '09', month: '05', year: '1961' };
    const both = (entry: Partial<AgeEntry>, passedAway = false) => {
      const whole = { ...born, ...entry };
      return [ageFields(whole, passedAway, today).bornOn, birthLeftOut(whole, passedAway, today)];
    };
    expect(both({ years: '65' })).toEqual(['1961-05-09', false]);
    expect(both({ years: '64' })).toEqual([null, true]);
    expect(both({ years: '' })).toEqual([null, false]); // the age is asked for first
    expect(both({ mode: 'months', months: '4', year: '2026', month: '08', day: '20' })).toEqual(['2026-08-20', false]);
    expect(both({ mode: 'months', months: '9', year: '2026', month: '08', day: '20' })).toEqual([null, true]);
    // The age somebody lived to is no quarrel with when they were born, unless they would still be living.
    expect(both({ years: '50' }, true)).toEqual(['1961-05-09', false]);
    expect(both({ years: '' }, true)).toEqual(['1961-05-09', false]);
    expect(both({ years: '80' }, true)).toEqual([null, true]);
  });

  it.each([
    ['years', member({ id: 'a', age: 62, ageNotedOn: '2025-01-01' })],
    ['months', member({ id: 'a', age: 0, ageMonths: 5, ageNotedOn: '2026-12-01' })],
    ['birth', member({ id: 'a', age: 65, bornOn: '1961-05-09', ageNotedOn: '2026-12-01' })],
    ['years, not known', member({ id: 'a', age: 75, passedAway: true, ageNotedOn: null })],
    ['birth and age lived to', member({ id: 'a', age: 88, passedAway: true, bornOn: '1931', ageNotedOn: '2026-01-01' })],
  ] as [string, Member][])('is not changed by opening and saving the form: %s', (_, saved) => {
    const again = toMember({ ...saved, age: undefined, ageMonths: undefined, ...ageFields(ageEntryOf(saved), saved.passedAway) }, saved, deps);
    expect(again).toEqual(saved);
  });
});

describe('a new person added beside somebody', () => {
  const papa = member({ id: 'papa', name: 'Rajesh', relation: 'Papa', partnerIds: ['mummy'], parentIds: ['dada', 'step'], parentKinds: { dada: 'birth', step: 'step' } });

  it('is joined the way the tree asked', () => {
    expect(linksBeside({ base: papa, link: 'child' })).toEqual({ parentIds: ['papa', 'mummy'], parentKinds: { papa: 'birth', mummy: 'birth' }, partnerIds: [] });
    expect(linksBeside({ base: { ...papa, partnerIds: ['a', 'b'] }, link: 'child' }).parentIds).toEqual(['papa']);
    expect(linksBeside({ base: papa, link: 'sibling' })).toEqual({ parentIds: ['dada', 'step'], parentKinds: { dada: 'birth', step: 'step' }, partnerIds: [] });
    expect(linksBeside({ base: papa, link: 'partner' })).toEqual({ parentIds: [], parentKinds: {}, partnerIds: ['papa'] });
    expect(linksBeside({ base: papa, link: 'parent' })).toEqual({ parentIds: [], parentKinds: {}, partnerIds: [] });
  });

  it('can be a parent by birth or a step parent while there is room', () => {
    expect(openParentKinds(papa)).toEqual(['birth', 'step']);
    expect(openParentKinds({ parentIds: ['a', 'b'], parentKinds: { a: 'birth', b: 'birth' } })).toEqual(['step']);
  });

  it('is offered the likely relations first', () => {
    expect(likelyRelations({ base: papa, link: 'parent' }, false)).toEqual(['Dadi', 'Dada']);
    expect(likelyRelations({ base: member({ id: 'me', relation: '' }), link: 'child' }, true)).toEqual(['Daughter', 'Son']);
    expect(likelyRelations({ base: member({ id: 'x', relation: 'Neighbour' }), link: 'child' }, false)).toEqual([]);
    expect(likelyRelations(null, false)).toEqual([]);
  });
});

describe('choosing people', () => {
  const dadi = member({ id: 'dadi', name: 'Savitri', age: 84, relation: 'Dadi' });
  const papa = member({ id: 'papa', name: 'Rajesh', age: 60, relation: 'Papa', parentIds: ['dadi'], parentKinds: { dadi: 'birth' } });
  const baby = member({ id: 'baby', name: 'Aarav', age: 2, relation: 'Son' });
  const ids = (people: Member[]) => people.map((m) => m.id);

  it('puts the likely ones first and hides nobody', () => {
    const { likely, others } = inLikelyOrder([baby, papa, dadi], 30, 'parent');
    expect([ids(likely), ids(others)]).toEqual([['papa', 'dadi'], ['baby']]);
    expect(ids(inLikelyOrder([baby, papa, dadi], 58, 'partner').likely)).toEqual(['papa']);
    expect(ids(inLikelyOrder([baby, papa], undefined, 'parent').likely)).toEqual(['baby', 'papa']);
  });

  it('finds somebody by name or relation', () => {
    const said = (m: Member) => (m.id === 'dadi' ? 'दादी' : m.relation);
    expect(ids(matching([papa, dadi], 'raj', said))).toEqual(['papa']);
    expect(ids(matching([papa, dadi], 'दादी', said))).toEqual(['dadi']);
    expect(ids(matching([papa, dadi], ' ', said))).toEqual(['papa', 'dadi']);
  });

  it('notices a parent picked together with their own parent, by birth only', () => {
    expect(parentOfParent(['papa', 'dadi'], {}, [papa, dadi])).toMatchObject({ elder: { id: 'dadi' }, younger: { id: 'papa' } });
    expect(parentOfParent(['papa', 'dadi'], { dadi: 'step' }, [papa, dadi])).toBeNull();
    expect(parentOfParent(['papa'], {}, [papa, dadi])).toBeNull();
  });
});

it('offers faces that fit the age first, and all of them', () => {
  const { fitting, others } = facesFor(72);
  expect(fitting.every((i) => FACES[i].ageGroup === 'elder')).toBe(true);
  expect([...fitting, ...others].sort((a, b) => a - b)).toEqual(FACES.map((_, i) => i));
});

it('counts what was typed but not added, once', () => {
  expect(withPending(['Dust'], ' Peanut  butter ')).toEqual(['Dust', 'Peanut butter']);
  expect(withPending(['Dust'], 'dust')).toEqual(['Dust']);
  expect(withPending(['Dust'], ' ')).toEqual(['Dust']);
});
