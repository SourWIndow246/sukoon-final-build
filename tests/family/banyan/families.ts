// Made-up families for the tree tests: a seeded generator, and the awkward cases from the review.

import type { TreePerson } from '../../../src/family/banyan';

/** The same numbers every run for the same seed. */
export function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

export const P = (id: string, parentIds: string[] = [], more: Partial<TreePerson> = {}): TreePerson => ({ id, parentIds, ...more });

export type FamilyOptions = {
  /** How often someone who married in has their own parents in the app too. */
  inLawParents?: number;
  /** How often a blood relative has a second marriage with children. */
  secondMarriage?: number;
  /** How often a child marries a cousin of the same generation. */
  cousins?: number;
  shuffle?: boolean;
};

/** Couples with two to four children each, until there are `n` people. */
export function family(n: number, seed: number, options: FamilyOptions = {}): TreePerson[] {
  const { inLawParents = 0.3, secondMarriage = 0, cousins = 0, shuffle = false } = options;
  const next = rng(seed * 7919 + 13);
  next();
  const people: TreePerson[] = [];
  const add = (parentIds: string[] = [], partnerIds: string[] = []) => {
    const person: TreePerson = { id: `p${people.length}`, parentIds, partnerIds };
    people.push(person);
    return person;
  };
  if (n <= 0) return [];
  if (n === 1) {
    add();
    return people;
  }
  let couples: [TreePerson, TreePerson][] = [[add(), add()]];
  while (people.length < n) {
    const born: TreePerson[] = [];
    const nextCouples: [TreePerson, TreePerson][] = [];
    for (const [a, b] of couples) {
      const count = 2 + Math.floor(next() * 3);
      for (let i = 0; i < count && people.length < n; i++) {
        const child = add([a.id, b.id]);
        const cousin = next() < cousins ? born.find((c) => c.parentIds[0] !== a.id) : undefined;
        if (cousin) {
          child.partnerIds = [cousin.id];
          nextCouples.push([child, cousin]);
        } else if (people.length < n) {
          if (next() < inLawParents && people.length + 3 <= n) {
            const x = add();
            const y = add();
            nextCouples.push([child, add([x.id, y.id], [child.id])]);
          } else nextCouples.push([child, add([], [child.id])]);
        }
        if (next() < secondMarriage && people.length < n) nextCouples.push([child, add([], [child.id])]);
        born.push(child);
      }
    }
    if (nextCouples.length === 0) break;
    couples = nextCouples;
  }
  if (shuffle) {
    for (let i = people.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [people[i], people[j]] = [people[j], people[i]];
    }
  }
  return people;
}

/** The eleven people of the approved drawing. */
export const ELEVEN: TreePerson[] = [
  P('Raghu'),
  P('Savitri'),
  P('Vinod', ['Raghu', 'Savitri']),
  P('Kamla'),
  P('Shanta'),
  P('Suresh', ['Vinod', 'Kamla']),
  P('Rajesh', ['Vinod', 'Kamla']),
  P('Meena', ['Shanta']),
  P('Isha', ['Rajesh', 'Meena']),
  P('Kabir', ['Rajesh', 'Meena']),
  P('Tara', ['Rajesh', 'Meena']),
];

export const CASES: Record<string, TreePerson[]> = {
  coupleNoChild: [P('husband', [], { partnerIds: ['wife'] }), P('wife')],
  twoMarriages: [P('papa'), P('w1'), P('w2'), P('a', ['papa', 'w1']), P('b', ['papa', 'w1']), P('c', ['papa', 'w2'])],
  threeMarriages: [
    P('dada'),
    P('dadi'),
    P('papa', ['dada', 'dadi']),
    P('w1'),
    P('w2'),
    P('w3'),
    P('a', ['papa', 'w1']),
    P('b', ['papa', 'w2']),
    P('c', ['papa', 'w3']),
    P('d', ['papa', 'w3']),
  ],
  fourMarriages: [
    P('papa'),
    P('w1'),
    P('w2'),
    P('w3'),
    P('w4'),
    P('a', ['papa', 'w1']),
    P('b', ['papa', 'w2']),
    P('c', ['papa', 'w3']),
    P('d', ['papa', 'w4']),
  ],
  halfSiblingOneParent: [P('ma'), P('pa'), P('h1', ['ma', 'pa']), P('h2', ['ma'])],
  bothSides: [P('dada'), P('dadi'), P('nana'), P('nani'), P('papa', ['dada', 'dadi']), P('mum', ['nana', 'nani']), P('me', ['papa', 'mum'])],
  bothSidesSiblings: [
    P('dada'),
    P('dadi'),
    P('nana'),
    P('nani'),
    P('papa', ['dada', 'dadi']),
    P('chacha', ['dada', 'dadi']),
    P('bua', ['dada', 'dadi']),
    P('mum', ['nana', 'nani']),
    P('mama', ['nana', 'nani']),
    P('mausi', ['nana', 'nani']),
    P('me', ['papa', 'mum']),
  ],
  mixedEntryOrder: [P('dada'), P('nana'), P('dadi'), P('nani'), P('papa', ['dada', 'dadi']), P('mum', ['nana', 'nani']), P('me', ['papa', 'mum'])],
  cousinsMarry: [
    P('g1'),
    P('g2'),
    P('a', ['g1', 'g2']),
    P('b', ['g1', 'g2']),
    P('sa'),
    P('sb'),
    P('c1', ['a', 'sa']),
    P('c2', ['b', 'sb']),
    P('kid', ['c1', 'c2']),
  ],
  uncleNiece: [P('g1'), P('g2'), P('a', ['g1', 'g2']), P('u', ['g1', 'g2']), P('sa'), P('niece', ['a', 'sa']), P('kid', ['u', 'niece'])],
  parentAndGrandparent: [P('g'), P('p', ['g']), P('c', ['p', 'g'])],
  oneParent: [P('ma'), P('me', ['ma']), P('kid', ['me'])],
  missingParents: [P('me', ['gone', 'ma']), P('ma', ['alsoGone'])],
  loopOfTwo: [P('a', ['b']), P('b', ['a'])],
  loopOfThree: [P('a', ['c']), P('b', ['a']), P('c', ['b']), P('d', ['c'])],
  ownParent: [P('a', ['a']), P('b', ['a'])],
  twoFamilies: [P('a1'), P('a2'), P('b1'), P('b2'), P('ac', ['a1', 'a2']), P('bc', ['b1', 'b2'])],
  stepMother: [
    P('papa', [], { partnerIds: ['ma', 'step'] }),
    P('ma'),
    P('step'),
    P('me', ['papa', 'ma', 'step'], { parentKinds: { step: 'step' } }),
    P('half', ['papa', 'step']),
  ],
  adopted: [P('ma'), P('pa'), P('me', ['ma', 'pa'], { parentKinds: { ma: 'step', pa: 'step' } })],
  threeBirthParents: [P('x'), P('y'), P('z'), P('me', ['x', 'y', 'z'])],
  ringOfMarriages: [
    P('a', [], { partnerIds: ['b', 'd'] }),
    P('b', [], { partnerIds: ['c'] }),
    P('c', [], { partnerIds: ['d'] }),
    P('d'),
    P('kid', ['a', 'b']),
  ],
  fatherAndDaughterMarryDaughterAndFather: [
    P('man', [], { partnerIds: ['wife'] }),
    P('daughter', ['man'], { partnerIds: ['wifesFather'] }),
    P('wifesFather'),
    P('wife', ['wifesFather']),
  ],
  oneSideGoesBackFurther: [
    P('gg1'),
    P('gg2'),
    P('g1', ['gg1', 'gg2']),
    P('g2'),
    P('papa', ['g1', 'g2']),
    P('nn'),
    P('nana', ['nn']),
    P('nanaBrother', ['nn']),
    P('cousinMum', ['nanaBrother']),
    P('mum', ['nana']),
    P('me', ['papa', 'mum']),
    P('eldest'),
    P('gg0', ['eldest']),
    P('ggUncle', ['gg0']),
  ],
  // The free way for the longest limb is the last thing on the right.
  longLimbAtTheEdge: [P('p0'), P('p1', ['p0']), P('p2', ['p0', 'p1']), P('p3', ['p1', 'p2']), P('p4', ['p0', 'p3'])],
  eldestMarriedIn: [
    P('dada'),
    P('dadi'),
    P('a', ['dada', 'dadi'], { bornOrder: 1 }),
    P('b', ['dada', 'dadi'], { bornOrder: 2 }),
    P('c', ['dada', 'dadi'], { bornOrder: 3 }),
    P('nana'),
    P('nani'),
    P('s', ['nana', 'nani'], { partnerIds: ['a'] }),
  ],
  manyChildren: [P('pa'), P('ma'), ...Array.from({ length: 12 }, (_, i) => P(`k${i}`, ['pa', 'ma']))],
};
