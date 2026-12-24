import { describe as describePerson, relativesOf } from '../../../src/family/banyan';
import { CASES, ELEVEN, family, P } from './families';

const sorted = (ids: string[]) => [...ids].sort();

describe('describe', () => {
  test('gives parents, partners, brothers and sisters, and children', () => {
    expect(describePerson(ELEVEN, 'Rajesh')).toEqual({
      parents: [
        { id: 'Vinod', kind: 'birth' },
        { id: 'Kamla', kind: 'birth' },
      ],
      partners: ['Meena'],
      siblings: [{ id: 'Suresh', kind: 'full' }],
      children: [
        { id: 'Isha', kind: 'birth' },
        { id: 'Kabir', kind: 'birth' },
        { id: 'Tara', kind: 'birth' },
      ],
    });
  });

  test('a saved partner counts from both sides, even without children', () => {
    expect(describePerson(CASES.coupleNoChild, 'husband').partners).toEqual(['wife']);
    expect(describePerson(CASES.coupleNoChild, 'wife').partners).toEqual(['husband']);
  });

  test('tells half and step siblings from full ones', () => {
    expect(describePerson(CASES.twoMarriages, 'a').siblings).toEqual([
      { id: 'b', kind: 'full' },
      { id: 'c', kind: 'half' },
    ]);
    const step = [P('pa'), P('ma'), P('sma'), P('me', ['pa', 'ma', 'sma'], { parentKinds: { sma: 'step' } }), P('hers', ['sma'])];
    expect(describePerson(step, 'me').siblings).toEqual([{ id: 'hers', kind: 'step' }]);
    expect(describePerson(step, 'hers').siblings).toEqual([{ id: 'me', kind: 'step' }]);
    expect(describePerson(step, 'sma').children).toEqual([
      { id: 'me', kind: 'step' },
      { id: 'hers', kind: 'birth' },
    ]);
  });

  test('a parent who is not known does not make someone a half sibling', () => {
    expect(describePerson(CASES.halfSiblingOneParent, 'h1').siblings).toEqual([{ id: 'h2', kind: 'full' }]);
  });

  test('children come eldest first', () => {
    const people = [P('ma'), P('young', ['ma'], { bornOrder: 3 }), P('old', ['ma'], { bornOrder: 1 }), P('unknown', ['ma'])];
    expect(describePerson(people, 'ma').children.map((c) => c.id)).toEqual(['old', 'young', 'unknown']);
  });

  test('missing parents, loops and unknown people are harmless', () => {
    expect(describePerson(CASES.missingParents, 'me').parents).toEqual([{ id: 'ma', kind: 'birth' }]);
    expect(describePerson(CASES.ownParent, 'a').parents).toEqual([]);
    expect(describePerson(ELEVEN, 'nobody')).toEqual({ parents: [], partners: [], siblings: [], children: [] });
    for (const id of ['a', 'b', 'c', 'd']) expect(describePerson(CASES.loopOfThree, id).parents.length).toBeLessThanOrEqual(1);
  });
});

describe('relativesOf', () => {
  test('blood relatives share an ancestor; partners and in-laws are kept apart', () => {
    const of = relativesOf(ELEVEN, 'Rajesh');
    expect(sorted(of.blood)).toEqual(['Isha', 'Kabir', 'Kamla', 'Raghu', 'Savitri', 'Suresh', 'Tara', 'Vinod']);
    expect(of.partners).toEqual(['Meena']);
    expect(of.inLaws).toEqual(['Shanta']);
    expect(of.step).toEqual([]);
  });

  test('says how far up and down each blood relative is, nearest first', () => {
    const of = relativesOf(CASES.bothSidesSiblings, 'me');
    expect(of.closeness.papa).toEqual({ up: 1, down: 0 });
    expect(of.closeness.nani).toEqual({ up: 2, down: 0 });
    expect(of.closeness.chacha).toEqual({ up: 2, down: 1 }); // aunt or uncle
    expect(of.blood.slice(0, 2)).toEqual(['papa', 'mum']);
    expect(relativesOf(CASES.bothSidesSiblings, 'papa').closeness.me).toEqual({ up: 0, down: 1 });
    expect(relativesOf(CASES.bothSidesSiblings, 'papa').closeness.bua).toEqual({ up: 1, down: 1 });
    expect(relativesOf(CASES.cousinsMarry, 'c1').closeness.c2).toEqual({ up: 2, down: 2 });
  });

  test('a cousin you married is a partner and a blood relative, not an in-law', () => {
    const of = relativesOf(CASES.cousinsMarry, 'c1');
    expect(of.partners).toEqual(['c2']);
    expect(of.blood).toContain('c2');
    expect(sorted(of.inLaws)).toEqual(['sb']);
  });

  test('step parents never count as blood', () => {
    const of = relativesOf(CASES.stepMother, 'me');
    expect(sorted(of.blood)).toEqual(['half', 'ma', 'papa']);
    expect(of.step).toEqual(['step']);
    expect(relativesOf(CASES.adopted, 'me')).toMatchObject({ blood: [], step: ['ma', 'pa'] });
  });

  test('blood goes both ways, for any family', () => {
    for (const seed of [1, 2, 3]) {
      const people = family(40, seed, { secondMarriage: 0.2, cousins: 0.2 });
      const blood = new Map(people.map((p) => [p.id, new Set(relativesOf(people, p.id).blood)]));
      for (const a of people) for (const b of people) expect(blood.get(a.id)!.has(b.id)).toBe(blood.get(b.id)!.has(a.id));
    }
  });
});
