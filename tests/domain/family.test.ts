import {
  ancestorFlags,
  birthParentIds,
  createsCycle,
  familyLayers,
  livingMembers,
  selfMember,
  siblingLinks,
  unlinkParent,
} from '../../src/domain/family';
import type { Member } from '../../src/domain/types';
import { member } from '../db/fixtures';

const ids = (rows: Member[][]) => rows.map((row) => row.map((m) => m.id));

/**
 * Three generations, both sides of the family:
 *   dadi (diabetes) -> papa ----+
 *                               +-> asha
 *   nana (hypertension) -> mummy +
 * `outsider` is unrelated and has a flag of their own.
 */
function threeGenerations(): Member[] {
  return [
    member({ id: 'dadi', name: 'Dadi', familyFlags: ['diabetes'] }),
    member({ id: 'nana', name: 'Nana', familyFlags: ['hypertension'] }),
    member({ id: 'papa', name: 'Papa', parentIds: ['dadi'] }),
    member({ id: 'mummy', name: 'Mummy', parentIds: ['nana'] }),
    member({ id: 'asha', name: 'Asha', kind: 'Child', parentIds: ['papa', 'mummy'] }),
    member({ id: 'outsider', name: 'Outsider', familyFlags: ['cancer'] }),
  ];
}

describe('ancestorFlags', () => {
  it('lists grandparents flags through both parent branches, with the relative name', () => {
    expect(ancestorFlags('asha', threeGenerations())).toEqual([
      { condition: 'diabetes', relative: 'Dadi' },
      { condition: 'hypertension', relative: 'Nana' },
    ]);
  });

  it('includes flags on the parents themselves, before their own parents', () => {
    const family = [
      member({ id: 'g', name: 'Grandparent', familyFlags: ['Diabetes'] }),
      member({ id: 'p', name: 'Parent', familyFlags: ['Asthma'], parentIds: ['g'] }),
      member({ id: 's', name: 'Spouse', familyFlags: ['Thyroid'] }),
      member({ id: 'c', name: 'Child', parentIds: ['p', 's'] }),
      member({ id: 'o', name: 'Unrelated', familyFlags: ['Cancer'] }),
    ];
    expect(ancestorFlags('c', family)).toEqual([
      { condition: 'Asthma', relative: 'Parent' },
      { condition: 'Diabetes', relative: 'Grandparent' },
      { condition: 'Thyroid', relative: 'Spouse' },
    ]);
  });

  it('lists every flag of an ancestor with several flags', () => {
    const family = [
      member({ id: 'g', name: 'Dadi', familyFlags: ['diabetes', 'thyroid'] }),
      member({ id: 'c', parentIds: ['g'] }),
    ];
    expect(ancestorFlags('c', family)).toEqual([
      { condition: 'diabetes', relative: 'Dadi' },
      { condition: 'thyroid', relative: 'Dadi' },
    ]);
  });

  it('lists a shared ancestor only once', () => {
    const family = [
      member({ id: 'g', name: 'Great', familyFlags: ['diabetes'] }),
      member({ id: 'a', name: 'A', parentIds: ['g'] }),
      member({ id: 'b', name: 'B', parentIds: ['g'] }),
      member({ id: 'c', name: 'Child', parentIds: ['a', 'b'] }),
    ];
    expect(ancestorFlags('c', family)).toEqual([{ condition: 'diabetes', relative: 'Great' }]);
  });

  it('does not include the member own flags, siblings or descendants', () => {
    const family = threeGenerations();
    expect(ancestorFlags('dadi', family)).toEqual([]);
    expect(ancestorFlags('papa', family)).toEqual([{ condition: 'diabetes', relative: 'Dadi' }]);
  });

  it('returns nothing for an unknown member or a missing parent', () => {
    expect(ancestorFlags('nobody', threeGenerations())).toEqual([]);
    expect(ancestorFlags('c', [member({ id: 'c', parentIds: ['ghost'] })])).toEqual([]);
  });

  it('cannot loop forever or count the member as their own ancestor', () => {
    const family = [
      member({ id: 'a', name: 'A', familyFlags: ['X'], parentIds: ['b'] }),
      member({ id: 'b', name: 'B', familyFlags: ['Y'], parentIds: ['a'] }),
    ];
    expect(ancestorFlags('a', family)).toEqual([{ condition: 'Y', relative: 'B' }]);
  });
});

describe('createsCycle', () => {
  it('is true when the new parent is already a descendant of the child', () => {
    // asha is Dadi's granddaughter, so Asha cannot become Dadi's parent.
    expect(createsCycle('dadi', 'asha', threeGenerations())).toBe(true);
    expect(createsCycle('dadi', 'papa', threeGenerations())).toBe(true);
  });

  it('is true when a member would become their own parent', () => {
    expect(createsCycle('papa', 'papa', threeGenerations())).toBe(true);
  });

  it('is false for a valid new parent link', () => {
    expect(createsCycle('asha', 'nana', threeGenerations())).toBe(false);
    expect(createsCycle('asha', 'outsider', threeGenerations())).toBe(false);
  });

  it('is false for an unknown parent and does not throw', () => {
    expect(createsCycle('asha', 'ghost', threeGenerations())).toBe(false);
  });

  it('terminates on data that already contains a cycle', () => {
    const family = [
      member({ id: 'a', parentIds: ['b'] }),
      member({ id: 'b', parentIds: ['a'] }),
      member({ id: 'c' }),
    ];
    expect(createsCycle('c', 'a', family)).toBe(false);
  });
});

describe('familyLayers', () => {
  it('returns grandparents, then parents, then children', () => {
    const family = threeGenerations().filter((m) => m.id !== 'outsider');
    expect(ids(familyLayers(family))).toEqual([['dadi', 'nana'], ['papa', 'mummy'], ['asha']]);
  });

  it('puts members with no parents in the first layer, in the order given', () => {
    expect(ids(familyLayers(threeGenerations()))).toEqual([
      ['dadi', 'nana', 'outsider'],
      ['papa', 'mummy'],
      ['asha'],
    ]);
  });

  it('places a member one layer below their deepest parent', () => {
    const family = [
      member({ id: 'g' }),
      member({ id: 'p', parentIds: ['g'] }),
      member({ id: 'c', parentIds: ['p'] }),
    ];
    expect(ids(familyLayers(family))).toEqual([['g'], ['p'], ['c']]);
  });

  it('puts a partner with no parents in the app in the row above their youngest child, beside the other parent', () => {
    const family = [
      member({ id: 'g' }),
      member({ id: 'p', parentIds: ['g'] }),
      member({ id: 'spouse' }),
      member({ id: 'c', parentIds: ['p', 'spouse'] }),
    ];
    expect(ids(familyLayers(family))).toEqual([['g'], ['p', 'spouse'], ['c']]);
  });

  it("brings a parent down to the row just above their children when the other parent's side goes back further", () => {
    const family = [
      member({ id: 'great' }),
      member({ id: 'dadaji', parentIds: ['great'] }),
      member({ id: 'papa', parentIds: ['dadaji'] }),
      member({ id: 'chacha', parentIds: ['dadaji'] }),
      member({ id: 'nana' }),
      member({ id: 'mummy', parentIds: ['nana'] }),
      member({ id: 'aarav', parentIds: ['papa', 'mummy'] }),
    ];
    const rowOf = new Map(familyLayers(family).flatMap((layer, row) => layer.map((m) => [m.id, row] as const)));
    for (const child of family) {
      for (const parentId of child.parentIds) expect(rowOf.get(parentId)).toBe((rowOf.get(child.id) as number) - 1);
    }
  });

  it('never loops forever on parent links that go round in a circle', () => {
    const family = [member({ id: 'a', parentIds: ['b'] }), member({ id: 'b', parentIds: ['a'] }), member({ id: 'c', parentIds: ['a'] })];
    expect(familyLayers(family).flat()).toHaveLength(3);
  });

  it('ignores parent links to members that no longer exist', () => {
    const family = [member({ id: 'a', parentIds: ['ghost'] }), member({ id: 'b' })];
    expect(ids(familyLayers(family))).toEqual([['a', 'b']]);
  });

  it('returns no layers for an empty family', () => {
    expect(familyLayers([])).toEqual([]);
  });

  it('terminates on a cycle and still returns every member once', () => {
    const family = [
      member({ id: 'a', parentIds: ['b'] }),
      member({ id: 'b', parentIds: ['a'] }),
    ];
    const flat = familyLayers(family)
      .flat()
      .map((m) => m.id)
      .sort();
    expect(flat).toEqual(['a', 'b']);
  });
});

describe('unlinkParent', () => {
  const family = [
    member({ id: 'p' }),
    member({ id: 'c', parentIds: ['p', 'q'] }),
    member({ id: 'q' }),
  ];

  it('removing a parent keeps their children and other members', () => {
    const result = unlinkParent(family, 'p');
    expect(result.map((m) => m.id)).toEqual(['c', 'q']);
    expect(result[0].parentIds).toEqual(['q']);
  });

  it('removes the id from every parentIds list', () => {
    const many = [
      member({ id: 'p' }),
      member({ id: 'c1', parentIds: ['p'] }),
      member({ id: 'c2', parentIds: ['p', 'x'] }),
      member({ id: 'x' }),
    ];
    const result = unlinkParent(many, 'p');
    expect(result.map((m) => m.parentIds)).toEqual([[], ['x'], []]);
  });

  it('does not change the members it was given', () => {
    unlinkParent(family, 'p');
    expect(family.map((m) => m.id)).toEqual(['p', 'c', 'q']);
    expect(family[1].parentIds).toEqual(['p', 'q']);
  });

  it('returns an empty list when the only member is removed', () => {
    expect(unlinkParent([member({ id: 'p' })], 'p')).toEqual([]);
  });

  it('leaves everyone alone when the id is unknown', () => {
    expect(unlinkParent(family, 'ghost')).toEqual(family);
  });
});

describe('step parents', () => {
  const family = [
    member({ id: 'dada', name: 'Dada', familyFlags: ['thyroid'] }),
    member({ id: 'ravi', name: 'Ravi', familyFlags: ['diabetes'], parentIds: ['dada'] }),
    member({ id: 'mummy', name: 'Mummy', familyFlags: ['cancer'] }),
    member({ id: 'kid', parentIds: ['mummy', 'ravi'], parentKinds: { mummy: 'birth', ravi: 'step' } }),
  ];

  it('pass nothing down, and neither does anyone above them', () => {
    expect(ancestorFlags('kid', family)).toEqual([{ condition: 'cancer', relative: 'Mummy' }]);
    expect(birthParentIds(family[3])).toEqual(['mummy']);
  });

  it('still count when looking for a loop, and in the rows of the tree', () => {
    expect(createsCycle('dada', 'kid', family)).toBe(true);
    expect(ids(familyLayers(family))).toEqual([['dada'], ['ravi', 'mummy'], ['kid']]);
  });

  it('count as birth parents when no kind was given', () => {
    expect(birthParentIds(member({ id: 'x', parentIds: ['a', 'b'], parentKinds: {} }))).toEqual(['a', 'b']);
  });
});

describe('familyLayers with couples', () => {
  const couple = (a: string, b: string, rest: Partial<Member> = {}) => [
    member({ id: a, partnerIds: [b], ...rest }),
    member({ id: b, partnerIds: [a] }),
  ];

  it('puts a couple without children in the same row', () => {
    const family = [member({ id: 'dada' }), member({ id: 'papa', parentIds: ['dada'] }), ...couple('chacha', 'chachi', { parentIds: ['dada'] })];
    expect(ids(familyLayers(family))).toEqual([['dada'], ['papa', 'chacha', 'chachi']]);
  });

  it('takes the children of the partner who married in down with them', () => {
    const family = [
      member({ id: 'dada' }),
      member({ id: 'papa', parentIds: ['dada'] }),
      member({ id: 'me', parentIds: ['papa'], partnerIds: ['wife'] }),
      member({ id: 'wife', partnerIds: ['me'] }),
      member({ id: 'her-son', parentIds: ['wife'] }),
    ];
    expect(ids(familyLayers(family))).toEqual([['dada'], ['papa'], ['me', 'wife'], ['her-son']]);
  });

  it('does not hang when someone is linked as the partner of their own parent', () => {
    const family = [member({ id: 'a', partnerIds: ['b'] }), member({ id: 'b', parentIds: ['a'], partnerIds: ['a'] })];
    expect(familyLayers(family).flat()).toHaveLength(2);
  });
});

describe('unlinkParent', () => {
  it('takes the person off their partner and out of the parent kinds too', () => {
    const family = [
      member({ id: 'papa', partnerIds: ['mummy'] }),
      member({ id: 'mummy', partnerIds: ['papa'] }),
      member({ id: 'kid', parentIds: ['papa', 'mummy'] }),
    ];
    expect(unlinkParent(family, 'papa')).toMatchObject([
      { id: 'mummy', partnerIds: [] },
      { id: 'kid', parentIds: ['mummy'], parentKinds: { mummy: 'birth' } },
    ]);
  });
});

describe('livingMembers', () => {
  it('leaves out only those who have died', () => {
    const family = [member({ id: 'pardadi', passedAway: true }), member({ id: 'papa' })];
    expect(livingMembers(family).map((m) => m.id)).toEqual(['papa']);
  });
});

describe('selfMember', () => {
  const papa = member({ id: 'papa', relation: 'Papa' });
  const me = member({ id: 'me', relation: ' self ' });

  it('is the one chosen', () => {
    expect(selfMember('papa', [papa, me])?.id).toBe('papa');
  });

  it('is the one whose relation says Self when nobody was chosen, or the one chosen is gone', () => {
    expect(selfMember(null, [papa, me])?.id).toBe('me');
    expect(selfMember('gone', [papa, me])?.id).toBe('me');
  });

  it('is nobody when that is not clear', () => {
    expect(selfMember(null, [papa])).toBeNull();
    expect(selfMember(null, [me, member({ id: 'too', relation: 'Self' })])).toBeNull();
  });
});

describe('siblingLinks', () => {
  it('gives a new brother or sister the same parents, of the same kinds', () => {
    const me = member({ id: 'me', parentIds: ['mummy', 'ravi'], parentKinds: { mummy: 'birth', ravi: 'step' } });
    expect(siblingLinks(me)).toEqual({ parentIds: ['mummy', 'ravi'], parentKinds: { mummy: 'birth', ravi: 'step' } });
  });
});
