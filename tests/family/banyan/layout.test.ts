import { banyanLayout, trace, type TreePerson } from '../../../src/family/banyan';
import { apart, crossings, notFinite, outOfBirthOrder, problems, SIZE } from './checks';
import { CASES, ELEVEN, family, P } from './families';

const at = (people: TreePerson[], size = SIZE) => {
  const layout = banyanLayout(people, size);
  return { layout, node: new Map(layout.nodes.map((n) => [n.id, n])) };
};

describe('banyanLayout', () => {
  test('nobody: an empty tree', () => {
    expect(banyanLayout([], SIZE)).toMatchObject({ width: 0, height: 0, nodes: [], couples: [], limbs: [], trunks: [], unlinked: [], generations: [] });
  });

  test('one person stands on a trunk of their own', () => {
    const { layout } = at([P('me')]);
    expect(layout.unlinked).toEqual([]);
    expect(layout.nodes).toHaveLength(1);
    expect(layout.trunks).toHaveLength(1);
    expect(layout.trunks[0]).toMatchObject({ ids: ['me'], grounded: true, bottomY: layout.height });
  });

  test('the eldest are at the bottom and children grow from the knot between their parents', () => {
    const { layout, node } = at([P('ma'), P('pa'), P('me', ['ma', 'pa'])]);
    expect(node.get('ma')!.y).toBe(node.get('pa')!.y);
    expect(node.get('ma')!.y).toBeGreaterThan(node.get('me')!.y);
    const [couple] = layout.couples;
    expect(couple.knot.x).toBeCloseTo((node.get('ma')!.x + node.get('pa')!.x + SIZE.cellWidth) / 2);
    expect(layout.limbs[0].path[0]).toEqual(couple.knot);
    expect(node.get('me')!.x + SIZE.cellWidth / 2).toBeCloseTo(couple.knot.x);
    expect(layout.generations.map((g) => [g.index, g.y, g.size])).toEqual([
      [0, node.get('ma')!.y, 2],
      [1, node.get('me')!.y, 1],
    ]);
  });

  test('a couple without children is drawn', () => {
    const { layout } = at(CASES.coupleNoChild);
    expect(layout.couples).toHaveLength(1);
    expect(layout.couples[0].arms.map((a) => a.id).sort()).toEqual(['husband', 'wife']);
    expect(layout.unlinked).toEqual([]);
  });

  test.each(Object.entries(CASES))('%s: nothing overlaps, hides or merges', (name, people) => {
    const { layout } = at(people);
    expect(problems(people, layout)).toEqual([]);
    if (!/three|four|ring/i.test(name)) expect(apart(layout)).toEqual([]);
  });

  test('two marriages: the shared person stands in the middle', () => {
    const { node } = at(CASES.twoMarriages);
    const row = ['w1', 'papa', 'w2'].map((id) => node.get(id)!.x);
    expect((row[0] - row[1]) * (row[2] - row[1])).toBeLessThan(0);
  });

  test('a third marriage goes to the side, and its arm passes under the people between', () => {
    const { layout, node } = at(CASES.threeMarriages);
    const far = apart(layout);
    expect(far).toHaveLength(1);
    const couple = layout.couples.find((c) => far[0] === `${c.ids[0]} and ${c.ids[1]}`)!;
    const row = node.get('papa')!.y;
    const lowest = Math.max(...couple.arms.flatMap((a) => a.path.map((p) => p.y)));
    expect(lowest).toBeGreaterThan(row + SIZE.cellHeight);
  });

  test('a brother or sister who married into another family here stands on that side', () => {
    const { layout } = at(CASES.bothSidesSiblings);
    expect(crossings(layout)).toBe(0);
  });

  test('step limbs are marked and kept apart from birth limbs', () => {
    const { layout } = at(CASES.stepMother);
    const mine = layout.limbs.filter((l) => l.childId === 'me');
    expect(mine.map((l) => [l.kind, [...l.parentIds].sort()])).toEqual([
      ['birth', ['ma', 'papa']],
      ['step', ['step']],
    ]);
    expect(at(CASES.adopted).layout.limbs).toMatchObject([{ kind: 'step', childId: 'me' }]);
  });

  test('a step limb with no birth limb beside it goes to the middle', () => {
    for (const people of [CASES.adopted, [P('ma'), P('me', ['ma'], { parentKinds: { ma: 'step' } })]]) {
      const { layout, node } = at(people);
      const { path } = layout.limbs[0];
      expect(path[path.length - 1].x).toBeCloseTo(node.get('me')!.x + SIZE.cellWidth / 2);
      expect(path[0].x).toBeCloseTo(path[path.length - 1].x);
    }
  });

  test('a step limb leaves and arrives on the side it comes from', () => {
    const { layout, node } = at(CASES.stepMother);
    const limb = layout.limbs.find((l) => l.kind === 'step')!;
    const centre = (id: string) => node.get(id)!.x + SIZE.cellWidth / 2;
    const side = Math.sign(centre('me') - centre('step'));
    expect(Math.sign(limb.path[0].x - centre('step'))).toBe(side);
    expect(Math.sign(limb.path[limb.path.length - 1].x - centre('me'))).toBe(-side);
  });

  test('a short reach is one smooth curve, without a kink', () => {
    const { layout } = at(ELEVEN);
    expect(layout.limbs.find((l) => l.childId === 'Meena')!.path).toHaveLength(4);
  });

  test('brothers and sisters stand eldest first', () => {
    const { node } = at([P('ma'), P('c', ['ma'], { bornOrder: 3 }), P('a', ['ma'], { bornOrder: 1 }), P('b', ['ma'], { bornOrder: 2 })]);
    const x = ['a', 'b', 'c'].map((id) => node.get(id)!.x);
    expect(x).toEqual([...x].sort((p, q) => p - q));
  });

  test('an eldest child who married into another family here stands at the left, still before the others', () => {
    const { layout, node } = at(CASES.eldestMarriedIn);
    const row = ['s', 'a', 'b', 'c'].map((id) => node.get(id)!.x);
    expect(row).toEqual([...row].sort((p, q) => p - q));
    expect(crossings(layout)).toBe(0);
  });

  test('of two orders that cross as little, the one in order of birth wins', () => {
    const counts = Array.from({ length: 30 }, (_, seed) => {
      const people = family(11, seed + 1);
      const layout = banyanLayout(people, SIZE);
      return { crossed: crossings(layout), late: outOfBirthOrder(people, layout).length };
    });
    expect(counts.reduce((sum, c) => sum + c.crossed, 0)).toBe(0);
    // 36 when the order of birth is only where the search starts, 18 when it only counts in the score.
    expect(counts.reduce((sum, c) => sum + c.late, 0)).toBeLessThanOrEqual(4);
  });

  test('a side of the family that goes back fewer generations sits beside its own generation', () => {
    const { layout } = at(CASES.oneSideGoesBackFurther);
    const row = (id: string) => layout.nodes.find((n) => n.id === id)!.generation;
    expect(row('nana')).toBe(row('g1'));
    expect(row('nanaBrother')).toBe(row('g1'));
    expect(row('cousinMum')).toBe(row('papa'));
    expect(row('nn')).toBe(row('gg1'));
  });

  test('people without links wait on the side branch, away from the tree', () => {
    const people = [P('friend'), ...ELEVEN, P('lodger')];
    const { layout, node } = at(people);
    expect(layout.unlinked).toEqual(['friend', 'lodger']);
    expect(layout.shelf!.branches.length).toBeGreaterThan(0);
    expect(layout.shelf!.box.x).toBeGreaterThanOrEqual(layout.bounds.x + layout.bounds.width);
    expect(node.get('friend')!.generation).toBe(-1);
    expect(problems(people, layout)).toEqual([]);
    const many = [...ELEVEN, ...Array.from({ length: 40 }, (_, i) => P(`u${i}`))];
    expect(problems(many, at(many).layout)).toEqual([]);
  });

  test('when nobody is linked yet, "you" are the tree and the rest wait', () => {
    const people = [P('a'), P('me'), P('b')];
    expect(banyanLayout(people, SIZE).unlinked).toEqual(['me', 'b']);
    expect(banyanLayout(people, SIZE, { rootId: 'me' }).unlinked).toEqual(['a', 'b']);
    expect(banyanLayout([...ELEVEN, P('me')], SIZE, { rootId: 'me' }).unlinked).toEqual(['me']);
  });

  test('the eleven people of the drawing', () => {
    const { layout, node } = at(ELEVEN);
    const x = (id: string) => node.get(id)!.x;
    expect(problems(ELEVEN, layout)).toEqual([]);
    expect(crossings(layout)).toBe(0);
    expect(apart(layout)).toEqual([]);
    expect(layout.generations.map((g) => g.size)).toEqual([2, 3, 3, 3]);
    expect(x('Isha')).toBeLessThan(x('Kabir'));
    expect(x('Kabir')).toBeLessThan(x('Tara'));
    // Meena stands between Rajesh and her mother's side.
    expect(Math.sign(x('Meena') - x('Rajesh'))).toBe(Math.sign(x('Shanta') - x('Vinod')));
    expect(Math.sign(x('Rajesh') - x('Suresh'))).toBe(Math.sign(x('Meena') - x('Rajesh')));
    for (const t of layout.trunks) expect(t.bottomY).toBe(layout.height);
    // Two trunks reach the ground, as in the drawing: the eldest couple and Shanta.
    expect(layout.trunks.map((t) => [t.ids, t.grounded])).toEqual([
      [['Raghu', 'Savitri'], true],
      [['Shanta'], true],
    ]);
  });

  test('every limb of a trace is in the layout, by the same key', () => {
    for (const people of [ELEVEN, family(80, 5, { secondMarriage: 0.2 }), ...Object.values(CASES)]) {
      const keys = new Set(banyanLayout(people, SIZE).limbs.map((l) => l.key));
      for (const p of people) for (const key of trace(people, (q) => (q.id === p.id ? ['x'] : []), 'x').limbs) expect(keys).toContain(key);
    }
  });

  test('the same people give the same tree, and the input is left alone', () => {
    const people = family(60, 9, { secondMarriage: 0.2 });
    const before = JSON.stringify(people);
    expect(banyanLayout(people, SIZE)).toEqual(banyanLayout(people, SIZE));
    expect(JSON.stringify(people)).toBe(before);
  });

  test.each([
    ['plain', {}],
    ['shuffled', { shuffle: true }],
    ['second marriages', { secondMarriage: 0.25 }],
    ['everything', { secondMarriage: 0.15, cousins: 0.2, inLawParents: 0.5, shuffle: true }],
  ])('any family from 1 to 300 people: %s', (_name, options) => {
    for (const n of [1, 2, 3, 5, 8, 12, 20, 33, 50, 80, 120, 200, 300]) {
      for (const seed of n > 100 ? [1] : [1, 2, 3, 4]) {
        const people = family(n, seed, options);
        const layout = banyanLayout(people, SIZE);
        const found = problems(people, layout);
        const partners = new Map<string, number>();
        for (const c of layout.couples) for (const id of c.ids) partners.set(id, (partners.get(id) ?? 0) + 1);
        if (Math.max(0, ...partners.values()) < 3 && !('cousins' in options)) found.push(...apart(layout).map((p) => `${p} are apart`));
        expect({ n, seed, found: found.slice(0, 5) }).toEqual({ n, seed, found: [] });
      }
    }
  });

  test('works at other sizes, down to a tight phone cell and up to very large text', () => {
    for (const size of [
      { cellWidth: 74, cellHeight: 98, coupleGap: 4, gapX: 20, gapY: 28 },
      { cellWidth: 170, cellHeight: 210, coupleGap: 20, gapX: 24, gapY: 48 },
    ]) {
      for (const seed of [1, 2, 3]) {
        const people = family(45, seed, { secondMarriage: 0.1 });
        expect(problems(people, banyanLayout(people, size))).toEqual([]);
      }
    }
  });

  test('few limbs cross in a big family, in any entry order', () => {
    for (const shuffle of [false, true]) {
      const counts = Array.from({ length: 11 }, (_, seed) => crossings(banyanLayout(family(120, seed + 1, { shuffle }), SIZE))).sort((a, b) => a - b);
      expect(counts[5]).toBeLessThanOrEqual(5);
      expect(counts[10]).toBeLessThanOrEqual(10);
    }
  });

  test('the checks see a number that is not finite', () => {
    const { layout } = at(ELEVEN);
    expect(layout.shelf).toBeNull();
    expect(notFinite(layout)).toEqual([]);
    const [first, ...rest] = layout.nodes;
    expect(problems(ELEVEN, { ...layout, nodes: [{ ...first, x: NaN }, ...rest] })).toContain('layout.nodes.0.x is NaN');
    const limb = { ...layout.limbs[0], path: layout.limbs[0].path.map((p, i) => (i === 2 ? { ...p, y: Infinity } : p)) };
    expect(problems(ELEVEN, { ...layout, limbs: [limb, ...layout.limbs.slice(1)] })).toContain('layout.limbs.0.path.2.y is Infinity');
  });

  test('is fast enough to run while a screen opens', () => {
    const best = (n: number) => {
      const people = family(n, 3, { secondMarriage: 0.1 });
      return Math.min(...[0, 1, 2].map(() => {
        const start = performance.now();
        banyanLayout(people, SIZE);
        return performance.now() - start;
      }));
    };
    expect(best(120)).toBeLessThan(80);
    expect(best(300)).toBeLessThan(300);
  });
});
