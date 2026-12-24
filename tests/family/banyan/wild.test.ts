// Families no screen would set out to make: links picked at random, step parents, half brothers and
// sisters, partners across generations, several groups that do not touch, and parents who go round in a
// circle. Whatever was saved, everybody is drawn once, clear of everybody else.

import { banyanLayout, describe as describePerson, relativesOf, trace, type TreePerson } from '../../../src/family/banyan';
import { behindSomeone, looseEnds, notFinite, overlaps, SIZE } from './checks';
import { rng } from './families';

/** `kind` 0: parents entered earlier only; 1: partners too; 2: anyone at all, circles included. */
function wild(n: number, seed: number, kind: number): TreePerson[] {
  const next = rng(seed * 104729 + kind);
  next();
  next();
  const pick = (k: number) => Math.floor(next() * k);
  return Array.from({ length: n }, (_, i) => {
    const parentIds: string[] = [];
    const parentKinds: Record<string, 'birth' | 'step'> = {};
    const partnerIds: string[] = [];
    const range = kind === 2 ? n : i;
    if (range > 0 && next() < 0.7) {
      const count = next() < 0.25 ? 1 : 2;
      for (let k = 0; k < count; k++) parentIds.push(`p${kind === 2 ? pick(range) : Math.max(0, i - 1 - pick(Math.min(i, 14)))}`);
      if (next() < 0.2) {
        const step = `p${pick(range)}`;
        parentIds.push(step);
        parentKinds[step] = 'step';
      }
    }
    if (kind > 0 && i > 0 && next() < 0.25) partnerIds.push(`p${pick(i)}`);
    return { id: `p${i}`, parentIds, parentKinds, partnerIds, bornOrder: next() < 0.5 ? pick(50) : undefined };
  });
}

/** Wood may brush the empty corner of someone's place, but never the leaf their face is on. */
const LEAF_INSET = 14;

test.each([0, 1, 2])('random links of kind %i: everybody once, nothing on top of anybody, no wood through a face', (kind) => {
  for (const n of [1, 2, 3, 5, 8, 11, 20, 50]) {
    for (let seed = 1; seed <= 12; seed++) {
      const people = wild(n, seed, kind);
      const layout = banyanLayout(people, SIZE);
      const leaves = {
        ...layout,
        cell: { ...layout.cell, width: layout.cell.width - LEAF_INSET * 2 },
        nodes: layout.nodes.map((node) => ({ ...node, x: node.x + LEAF_INSET })),
      };
      const found = [...notFinite(layout), ...overlaps(layout), ...looseEnds(layout), ...behindSomeone(leaves)];
      if (new Set(layout.nodes.map((node) => node.id)).size !== n || layout.nodes.length !== n) found.push('someone is missing or drawn twice');
      expect({ n, seed, found: found.slice(0, 5) }).toEqual({ n, seed, found: [] });

      const last = `p${n - 1}`;
      trace(people, (p) => (p.id === 'p0' ? ['x'] : []), 'x');
      relativesOf(people, last);
      describePerson(people, last);
    }
  }
});
