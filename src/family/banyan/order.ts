// Who stands where in each row. Partners are one block, so nothing can come between them. The order
// of the blocks is chosen so that limbs cross as little as possible, then each row is spread out so
// parents stand under the middle of their children.

import type { Union } from './family';

export type Block = {
  /** Left to right before any mirroring. Empty for a channel, which keeps a way free for a long limb. */
  members: number[];
  width: number;
  mirrored: boolean;
  x: number;
  /** Limbs from below into this block, and from this block up. */
  below: Edge[];
  above: Edge[];
  /** The families its people were born into. */
  bornTo: Union[];
};

/** A place in a block, measured from its left edge before mirroring. */
export type Spot = { block: Block; offset: number };
/** `nth` is the child's place among the brothers and sisters, 0 for the eldest. A limb into a channel has none. */
export type Edge = { union: Union; from: Spot; to: Spot; nth?: number };

export const spotX = ({ block, offset }: Spot) => block.x + (block.mirrored ? block.width - offset : offset);

export type Spacing = { siblings: number; others: number; channel: number };

/**
 * Orders and spreads the rows in place. `rows[0]` is the eldest. `broods` are the places of the
 * children of each family, eldest first.
 */
export function arrange(rows: Block[][], broods: Spot[][], spacing: Spacing, cell: number): void {
  if (rows.length === 0) return;
  const start = rows.map((r) => [...r]);
  let best: { score: number; state: State } | null = null;
  const keep = () => {
    const score = scoreOf(rows, broods, cell);
    if (best === null || score < best.score - 1e-6) best = { score, state: save(rows) };
  };

  for (const way of ['right', 'both', 'eldest'] as const) {
    load(rows, { order: walk(start, way), mirrored: new Map(), x: new Map() });
    for (const row of rows) pack(row, spacing);
    settle(rows, spacing, 3);
    keep();
    for (let pass = 0; pass < 5; pass++) {
      const upwards = pass % 2 === 0;
      for (let k = 1; k < rows.length; k++) {
        const row = rows[upwards ? k : rows.length - 1 - k];
        const key = new Map(row.map((b) => [b, wish(b, upwards ? 'below' : 'above').at + b.width / 2]));
        row.sort((a, b) => (key.get(a) as number) - (key.get(b) as number));
        spread(row, upwards ? 'below' : 'above', spacing);
      }
      for (const row of rows) uncross(row, spacing);
      settle(rows, spacing, 2);
      keep();
      if (crossingsIn(rows) === 0) break;
    }
  }

  load(rows, best!.state);
  settle(rows, spacing, 6);
  for (const row of rows) for (const block of row) turn(block);
  settle(rows, spacing, 8);
}

// ---- the first order ----

export type Walk = 'right' | 'both' | 'eldest';

/**
 * Walks the family from the eldest: a couple, then their children, then the other partner's side.
 * Someone who married into another family here should stand at the edge of their brothers and
 * sisters, with that family beyond them: all on the right ('right'), in turn on both sides ('both'),
 * or in turn with an eldest child always on the left, where the eldest belongs ('eldest').
 */
export function walk(start: Block[][], way: Walk): Block[][] {
  const rows: Block[][] = start.map(() => []);
  const rowOf = new Map(start.flatMap((row, i) => row.map((b) => [b, i] as const)));
  const seen = new Set<Block>();
  const size = new Map<Block, number>();
  for (const row of [...start].reverse()) for (const b of row) size.set(b, b.above.reduce((sum, e) => sum + (size.get(e.to.block) ?? 0), 1));

  const visit = (block: Block) => {
    if (seen.has(block)) return;
    seen.add(block);
    const children = [...new Set(block.above.map((e) => e.to.block))];
    const otherSide = (child: Block) => child.below.map((e) => e.from.block).filter((b) => !seen.has(b));
    const left: Block[] = [];
    const right: Block[] = [];
    for (const child of children) {
      if (seen.has(child) || otherSide(child).length === 0) continue;
      const toLeft = way !== 'right' && (left.length < right.length || (way === 'eldest' && child === children[0]));
      (toLeft ? left : right).push(child);
    }
    // The families on the left have to stand before this one, but the child they share comes after.
    for (const child of left) {
      const theirs = otherSide(child);
      // An earlier family on the left may have led to this child already: then it stays placed.
      const placed = seen.has(child);
      seen.add(child);
      theirs.forEach(visit);
      if (!placed) seen.delete(child);
    }
    rows[rowOf.get(block) as number].push(block);
    for (const child of [...left, ...children.filter((c) => !left.includes(c) && !right.includes(c)), ...right]) visit(child);
    for (const e of block.below) visit(e.from.block);
  };
  // The eldest row first, and in it the one with the most people above.
  for (const row of start) for (const b of [...row].sort((p, q) => (size.get(q) as number) - (size.get(p) as number))) visit(b);
  return rows;
}

// ---- crossings ----

const farX = (e: Edge, side: 'below' | 'above') => spotX(side === 'below' ? e.from : e.to);
const nearOffset = (e: Edge, side: 'below' | 'above', mirrored: boolean) => {
  const spot = side === 'below' ? e.to : e.from;
  return mirrored ? spot.block.width - spot.offset : spot.offset;
};

/** How many limbs of `a` and `b` cross while `a` stands left of `b`. */
function between(a: Block, b: Block): number {
  let count = 0;
  for (const side of ['below', 'above'] as const) {
    for (const p of a[side]) for (const q of b[side]) if (p.union !== q.union && farX(p, side) > farX(q, side) + 0.01) count++;
  }
  return count;
}

/** How many of a block's own limbs cross each other. */
function inside(block: Block, mirrored: boolean): number {
  let count = 0;
  for (const side of ['below', 'above'] as const) {
    const edges = block[side];
    for (let i = 0; i < edges.length; i++) {
      for (let j = i + 1; j < edges.length; j++) {
        if (edges[i].union === edges[j].union) continue;
        const near = nearOffset(edges[i], side, mirrored) - nearOffset(edges[j], side, mirrored);
        const far = farX(edges[i], side) - farX(edges[j], side);
        if (near * far < -0.01) count++;
      }
    }
  }
  return count;
}

/** Whether `a` is a younger brother or sister of `b`. */
function younger(a: Block, b: Block): boolean {
  let count = 0;
  for (const p of a.below) {
    for (const q of b.below) if (p.union === q.union && p.nth !== undefined && q.nth !== undefined) count += Math.sign(p.nth - q.nth);
  }
  return count > 0;
}

/** Swaps neighbours and mirrors couples while that lowers the crossings of this row, or puts an elder child first at no cost. */
function uncross(row: Block[], spacing: Spacing): void {
  for (let round = 0, changed = true; changed && round < 12; round++) {
    changed = false;
    for (const block of row) {
      if (block.members.length > 1 && inside(block, !block.mirrored) < inside(block, block.mirrored)) {
        block.mirrored = !block.mirrored;
        changed = true;
      }
    }
    for (let i = 0; i + 1 < row.length; i++) {
      const [a, b] = [row[i], row[i + 1]];
      const gain = between(a, b) - between(b, a);
      if (gain > 0 || (gain === 0 && younger(a, b))) {
        row[i] = b;
        row[i + 1] = a;
        changed = true;
      }
    }
  }
  spread(row, 'both', spacing);
}

function crossingsIn(rows: Block[][]): number {
  let count = 0;
  for (const row of rows) {
    const edges = row.flatMap((b) => b.above).map((e) => ({ from: spotX(e.from), to: spotX(e.to) }));
    edges.sort((a, b) => a.from - b.from || a.to - b.to);
    const seen: number[] = [];
    for (const { to } of edges) {
      let [low, high] = [0, seen.length];
      while (low < high) {
        const mid = (low + high) >> 1;
        if (seen[mid] <= to + 0.01) low = mid + 1;
        else high = mid;
      }
      count += seen.length - low;
      seen.splice(low, 0, to);
    }
  }
  return count;
}

/** Fewer crossings first; then brothers and sisters in order of birth; then shorter limbs. */
function scoreOf(rows: Block[][], broods: Spot[][], cell: number): number {
  let length = 0;
  for (const row of rows) for (const b of row) for (const e of b.above) length += Math.abs(spotX(e.from) - spotX(e.to));
  let outOfOrder = 0;
  for (const brood of broods) {
    const xs = brood.map(spotX);
    for (let i = 1; i < xs.length; i++) if (xs[i] < xs[i - 1]) outOfOrder++;
  }
  return crossingsIn(rows) * 1000 + outOfOrder * 20 + length / cell;
}

// ---- places ----

type State = { order: Block[][]; mirrored: Map<Block, boolean>; x: Map<Block, number> };

function save(rows: Block[][]): State {
  const all = rows.flat();
  return { order: rows.map((r) => [...r]), mirrored: new Map(all.map((b) => [b, b.mirrored])), x: new Map(all.map((b) => [b, b.x])) };
}

function load(rows: Block[][], state: State): void {
  rows.forEach((row, i) => row.splice(0, row.length, ...state.order[i]));
  for (const block of rows.flat()) {
    block.mirrored = state.mirrored.get(block) ?? false;
    block.x = state.x.get(block) ?? 0;
  }
}

function gapBetween(a: Block, b: Block, spacing: Spacing): number {
  if (a.members.length === 0 || b.members.length === 0) return spacing.channel;
  return a.bornTo.some((u) => b.bornTo.includes(u)) ? spacing.siblings : spacing.others;
}

function pack(row: Block[], spacing: Spacing): void {
  row.forEach((b, i) => (b.x = i === 0 ? 0 : row[i - 1].x + row[i - 1].width + gapBetween(row[i - 1], b, spacing)));
}

type Look = 'below' | 'above' | 'both';

/** Where a block would like its left edge to be, and how much that matters. */
function wish(block: Block, look: Look): { at: number; weight: number } {
  let sum = 0;
  let weight = 0;
  const pull = block.members.length === 0 ? 8 : 1; // channels stay straight
  if (look !== 'above') {
    for (const e of block.below) {
      sum += (spotX(e.from) - nearOffset(e, 'below', block.mirrored)) * pull;
      weight += pull;
    }
  }
  if (look !== 'below') {
    // The middle of the children of each couple, once for each couple.
    const reach = new Map<Union, { low: number; high: number; offset: number }>();
    for (const e of block.above) {
      const x = spotX(e.to);
      const span = reach.get(e.union);
      if (span) {
        span.low = Math.min(span.low, x);
        span.high = Math.max(span.high, x);
      } else reach.set(e.union, { low: x, high: x, offset: nearOffset(e, 'above', block.mirrored) });
    }
    for (const { low, high, offset } of reach.values()) {
      sum += ((low + high) / 2 - offset) * pull * 1.5;
      weight += pull * 1.5;
    }
  }
  return weight > 0 ? { at: sum / weight, weight } : { at: block.x, weight: 0.01 };
}

/**
 * Puts every block as near as possible to where it wants to be, in this order and without overlap.
 * Neighbours that would overlap are merged into one run that moves together (pool adjacent violators).
 */
function spread(row: Block[], look: Look, spacing: Spacing): void {
  const packed: number[] = [];
  row.forEach((b, i) => packed.push(i === 0 ? 0 : packed[i - 1] + row[i - 1].width + gapBetween(row[i - 1], b, spacing)));
  const runs: { sum: number; weight: number; count: number }[] = [];
  row.forEach((block, i) => {
    const { at, weight } = wish(block, look);
    let run = { sum: (at - packed[i]) * weight, weight, count: 1 };
    for (let last = runs[runs.length - 1]; last && last.sum / last.weight > run.sum / run.weight; last = runs[runs.length - 1]) {
      runs.pop();
      run = { sum: last.sum + run.sum, weight: last.weight + run.weight, count: last.count + run.count };
    }
    runs.push(run);
  });
  let i = 0;
  for (const run of runs) for (let k = 0; k < run.count; k++, i++) row[i].x = run.sum / run.weight + packed[i];
}

/** Children over their parents, then parents under the middle of their children, a few times. */
function settle(rows: Block[][], spacing: Spacing, times: number): void {
  for (let k = 0; k < times; k++) {
    for (let r = 1; r < rows.length; r++) spread(rows[r], 'below', spacing);
    for (let r = rows.length - 2; r >= 0; r--) spread(rows[r], 'both', spacing);
  }
}

/** Mirrors a couple when that brings each partner nearer their own family and crosses nothing. */
function turn(block: Block): void {
  if (block.members.length < 2 || inside(block, !block.mirrored) > inside(block, block.mirrored)) return;
  const reach = (mirrored: boolean) => {
    let sum = 0;
    for (const side of ['below', 'above'] as const) {
      for (const e of block[side]) sum += Math.abs(farX(e, side) - block.x - nearOffset(e, side, mirrored));
    }
    return sum;
  };
  if (reach(!block.mirrored) < reach(block.mirrored) - 0.5) block.mirrored = !block.mirrored;
}
