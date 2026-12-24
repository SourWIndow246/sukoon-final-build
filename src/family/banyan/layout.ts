// The whole banyan: where everyone stands, and the wood that joins them. Pure: the screen draws
// what this returns, and the same people always give the same tree.
//
// Steps: clean links and rows (family.ts), blocks of partners put in order and spread out
// (order.ts), a lane for every family in each gap between rows (wood.ts), then the curves.

import { connected, limbKey, readFamily, type Family, type Union } from './family';
import { arrange, spotX, type Block, type Edge, type Spot } from './order';
import { boxOf } from './shapes';
import type {
  Box,
  CoupleArm,
  CurvePath,
  Point,
  TreeCouple,
  TreeLayout,
  TreeLimb,
  TreeNode,
  TreePerson,
  TreeSize,
  TreeTrunk,
} from './types';
import { assignLanes, route, type Bend, type Net } from './wood';

const FACE_AT = 0.36;
/** Step limbs leave and arrive a little to the side of a birth limb, so they never lie on it. */
const STEP_ASIDE = 0.22;

/** Sizes of the wood, for a cell 80 wide. */
const WOOD = { thin: 6.5, thick: 12, taper: 4, laneStep: 20, channel: 24, trunk: 20, trunkMost: 40 };

type Tie = { pair: [number, number]; key: string; knot: Spot; row: number; /** The partner who has to reach under others. */ far?: number };

export type TreeOptions = {
  /** "You". Only matters while nobody is linked: this person is the tree and the others wait. */
  rootId?: string;
};

export function banyanLayout(people: readonly TreePerson[], size: TreeSize, options: TreeOptions = {}): TreeLayout {
  const { cellWidth, cellHeight, gapX, gapY } = size;
  const family = readFamily(people);
  const { ids, generation } = family;
  const k = cellWidth / 80;
  const faceY = cellHeight * (size.faceAt ?? FACE_AT);
  const tuck = cellHeight * 0.05;
  const radius = cellWidth * 0.6;
  const cell = { width: cellWidth, height: cellHeight };
  if (ids.length === 0) {
    const nothing = { x: 0, y: 0, width: 0, height: 0 };
    return { width: 0, height: 0, nodes: [], couples: [], limbs: [], trunks: [], unlinked: [], shelf: null, generations: [], bounds: nothing, cell };
  }

  // Families with links, the biggest first. With no links at all, one person is the tree.
  const groups = connected(family);
  let trees = groups.filter((g) => g.length > 1).sort((a, b) => b.length - a.length);
  if (trees.length === 0) trees = [[(options.rootId !== undefined ? family.indexOf.get(options.rootId) : undefined) ?? 0]];
  const inTree = new Set(trees.flat());
  const unlinked = ids.map((_, i) => i).filter((i) => !inTree.has(i));

  const below = descendants(family);
  const woodEnd = (people: number) => Math.min(WOOD.thick, WOOD.thin + 2.2 * Math.log2(1 + people)) * k;
  const trunkWidth = (people: number) => Math.min(WOOD.trunkMost, WOOD.trunk + 4 * Math.log2(1 + people)) * k;

  // ---- blocks ----
  const blockOf: Block[] = [];
  const spotOf: Spot[] = [];
  const tieOf = new Map<string, Tie>();
  const trunkAt: { block: Block; spot: Spot; members: number[]; row: number; width: number }[] = [];
  const rowCount = Math.max(...trees.flat().map((i) => generation[i])) + 1;
  const laneCount = new Array<number>(rowCount).fill(1);
  const lowArms = new Array<number>(rowCount).fill(0);
  const netOf = new Map<Union, Map<number, Net>>(); // by the row the gap leads up to
  const armNet = new Map<Tie, Net>();
  const baseOf = new Map<Union, Spot>();
  const channelOf = new Map<Union, Map<number, Spot>>();
  const pairKey = (a: number, b: number) => [ids[a], ids[b]].sort().join('+');
  const spacing = { siblings: gapX, others: gapX * 1.6, channel: 4 * k };

  let right = 0;
  for (const tree of trees) {
    const here = new Set(tree);
    const rows: Block[][] = Array.from({ length: Math.max(...tree.map((i) => generation[i])) + 1 }, () => []);
    const ties = family.ties.filter(([a]) => here.has(a));
    for (const chain of partnerChains(tree, ties)) {
      const block = buildBlock(chain);
      rows[generation[chain.order[0]]].push(block);
    }

    const unions = family.unions.filter((u) => here.has(u.parents[0]));
    for (const union of unions) {
      const [a, b] = union.parents;
      const base = b === undefined ? spotOf[a] : tieOf.get(pairKey(a, b))!.knot;
      baseOf.set(union, base);
      // A free way through every row that a long limb has to pass.
      const top = Math.max(...union.children.map((c) => generation[c]));
      const ways = new Map<number, Spot>();
      let from = base;
      for (let row = generation[a] + 1; row <= top; row++) {
        for (const child of union.children) {
          if (generation[child] !== row) continue;
          connect(union, from, spotOf[child], union.children.indexOf(child));
          blockOf[child].bornTo.push(union);
        }
        if (row < top) {
          const width = WOOD.channel * k;
          const way: Block = { members: [], width, mirrored: false, x: 0, below: [], above: [], bornTo: [] };
          rows[row].push(way);
          const spot = { block: way, offset: width / 2 };
          connect(union, from, spot);
          ways.set(row, spot);
          from = spot;
        }
      }
      channelOf.set(union, ways);
    }

    arrange(rows, unions.map((u) => u.children.map((c) => spotOf[c])), spacing, cellWidth);

    const all = rows.flat();
    const left = Math.min(...all.map((b) => b.x));
    for (const b of all) b.x += right - left;
    right = Math.max(...all.map((b) => b.x + b.width)) + gapX * 3;

    // ---- lanes ----
    const gaps: Net[][] = rows.map(() => []);
    for (const union of unions) {
      const nets = new Map<number, Net>();
      let from = baseX(union);
      const top = Math.max(...union.children.map((c) => generation[c]));
      for (let row = generation[union.parents[0]] + 1; row <= top; row++) {
        const way = channelOf.get(union)?.get(row);
        const high = union.children.filter((c) => generation[c] === row).map((c) => childX(union, c));
        const net: Net = { low: [from], high: way ? [...high, spotX(way)] : high, lane: 0 };
        nets.set(row, net);
        gaps[row].push(net);
        if (way) from = spotX(way);
      }
      netOf.set(union, nets);
    }
    for (const tie of tieOf.values()) {
      if (tie.far === undefined || !here.has(tie.far)) continue;
      const net: Net = { low: [], high: [lowStart(tie), spotX(tie.knot)], lane: 0 };
      armNet.set(tie, net);
      gaps[tie.row].push(net);
      lowArms[tie.row] = 1;
    }
    gaps.forEach((nets, row) => {
      laneCount[row] = Math.max(laneCount[row], assignLanes(nets, cellWidth * 0.2, radius * 1.3));
    });
  }

  // ---- rows, from the top of the screen down ----
  const laneStep = WOOD.laneStep * k;
  const rowTop = new Array<number>(rowCount).fill(0);
  const gapFloor = new Array<number>(rowCount).fill(0); // the lower edge of the gap under each row
  const depth = (row: number) => cellHeight + gapY + (laneCount[row] - 1) * laneStep + (row === 0 ? gapY * 0.2 + lowArms[0] * laneStep : 0);
  const treeHeight = rowTop.reduce((sum, _, row) => sum + depth(row), 0);
  // The side branch can need more rows than the tree has. Both stand on the same ground.
  const shelfStep = cellHeight + gapY;
  const shelfPerRow = Math.ceil(unlinked.length / Math.ceil(Math.sqrt(unlinked.length))) || 1;
  const shelfHeight = Math.ceil(unlinked.length / shelfPerRow) * shelfStep;
  const ground = Math.max(treeHeight, shelfHeight);
  let y = ground - treeHeight;
  for (let row = rowCount - 1; row >= 0; row--) {
    rowTop[row] = y;
    y += depth(row);
    gapFloor[row] = y;
  }
  const laneY = (row: number, lane: number) => gapFloor[row] - gapY * 0.42 - lane * laneStep;
  const rowFoot = (row: number) => rowTop[row] + cellHeight;

  // ---- wood ----
  const couples: TreeCouple[] = [...tieOf.values()].map((tie) => {
    const knot = { x: spotX(tie.knot), y: rowTop[tie.row] + faceY };
    const arms = tie.pair.map((i): CoupleArm => {
      const born = family.birth[i].length + family.step[i].length > 0;
      const path = tie.far === i ? dip(tie, knot) : shortArm(i, knot);
      const [startWidth, endWidth] = born ? [10 * k, 11 * k] : [7 * k, 9 * k];
      return { id: ids[i], path, startWidth, endWidth, box: boxOf(path, endWidth) };
    });
    return { key: tie.key, ids: [ids[tie.pair[0]], ids[tie.pair[1]]], knot, arms: [arms[0], arms[1]] };
  });

  const limbs: TreeLimb[] = [];
  for (const union of baseOf.keys()) {
    const start: Point = { x: baseX(union), y: rowTop[generation[union.parents[0]]] + faceY };
    for (const child of union.children) {
      const bends: Bend[] = [];
      for (let row = generation[union.parents[0]] + 1; row <= generation[child]; row++) {
        const last = row === generation[child];
        const lane = laneY(row, (netOf.get(union) as Map<number, Net>).get(row)!.lane);
        const toX = last ? childX(union, child) : spotX(channelOf.get(union)!.get(row) as Spot);
        bends.push({ fromY: bends.length === 0 ? start.y : rowTop[row - 1], lane, toX, toY: rowFoot(row) - (last ? tuck : 0) });
      }
      const path = route(start, bends, radius, 3 * k);
      const thin = union.kind === 'step' ? 0.6 : 1;
      const endWidth = woodEnd(below[child]) * thin;
      const startWidth = endWidth + WOOD.taper * k * thin;
      limbs.push({
        key: limbKey(family, child, union.parents),
        parentIds: union.parents.map((p) => ids[p]),
        childId: ids[child],
        kind: union.kind,
        family: union.key,
        path,
        startWidth,
        endWidth,
        box: boxOf(path, startWidth),
      });
    }
  }

  const nodes: TreeNode[] = trees.flat().map((i) => ({ id: ids[i], x: spotX(spotOf[i]) - cellWidth / 2, y: rowTop[generation[i]], generation: generation[i] }));
  nodes.sort((a, b) => a.generation - b.generation || a.x - b.x);

  const trunks = trunkAt
    .sort((a, b) => a.row - b.row || spotX(a.spot) - spotX(b.spot))
    .map(({ spot, members, row, width }): TreeTrunk => {
      const x = spotX(spot);
      const topY = members.length > 1 ? rowTop[row] + faceY : rowFoot(row) - tuck;
      const grounded = row === 0 || isFree({ x: x - width / 2 - 6 * k, y: rowFoot(row), width: width + 12 * k, height: ground - rowFoot(row) });
      return {
        key: members.map((i) => ids[i]).join('+'),
        ids: members.map((i) => ids[i]),
        x,
        topY,
        bottomY: grounded ? ground : rowFoot(row) + gapY * 0.2,
        width,
        topWidth: width * 0.5,
        grounded,
      };
    });

  const generations = rowTop.map((top, index) => ({ index, y: top, size: nodes.filter((n) => n.generation === index).length }));
  // Limbs count too: the free way of a long one can be the last thing on the right.
  const woodBoxes = [...limbs, ...couples.flatMap((c) => c.arms)].map((w) => w.box);
  const treeRight = Math.max(...nodes.map((n) => n.x + cellWidth), ...woodBoxes.map((b) => b.x + b.width));
  const bounds: Box = { x: 0, y: ground - treeHeight, width: treeRight, height: treeHeight };
  const waiting = unlinked.map((i) => ids[i]);
  const shelf = shelfFor(waiting);

  return {
    width: shelf ? shelf.box.x + shelf.box.width : treeRight,
    height: ground,
    nodes: shelf ? [...nodes, ...shelf.nodes] : nodes,
    couples,
    limbs,
    trunks,
    unlinked: waiting,
    shelf: shelf && { box: shelf.box, branches: shelf.branches },
    generations,
    bounds,
    cell,
  };

  // ---- helpers that need the sizes above ----

  function connect(union: Union, from: Spot, to: Spot, nth?: number): void {
    const edge: Edge = { union, from, to, nth };
    from.block.above.push(edge);
    to.block.below.push(edge);
  }

  /** Where a family's limbs start. A step limb beside other limbs of the same parent leaves on the side of the children. */
  function baseX(union: Union): number {
    const x = spotX(baseOf.get(union) as Spot);
    if (union.kind === 'birth' || union.parents.length === 2 || !family.unions.some((u) => u !== union && u.parents.includes(union.parents[0]))) return x;
    const middle = union.children.reduce((sum, c) => sum + spotX(spotOf[c]), 0) / union.children.length;
    return x + (middle < x ? -1 : 1) * cellWidth * STEP_ASIDE;
  }

  /** Where a limb reaches the child: in the middle, or for a step limb beside a birth limb on the side it comes from. */
  function childX(union: Union, child: number): number {
    const x = spotX(spotOf[child]);
    if (union.kind === 'birth' || family.birth[child].length === 0) return x;
    return x + (spotX(baseOf.get(union) as Spot) < x ? -1 : 1) * cellWidth * STEP_ASIDE;
  }

  /** One block for a set of partners: the gaps between them, their knots, and the trunk under them. */
  function buildBlock(chain: Chain): Block {
    const { order, joined } = chain;
    const row = generation[order[0]];
    const block: Block = { members: order, width: 0, mirrored: false, x: 0, below: [], above: [], bornTo: [] };
    const place = new Map(order.map((i, at) => [i, at]));
    const isRoot = order.every((i) => family.birth[i].length + family.step[i].length === 0);
    const people = Math.max(...order.map((i) => below[i]));
    const width = trunkWidth(people);
    const hasChild = ([a, b]: [number, number]) => family.unions.some((u) => u.parents.includes(a) && u.parents.includes(b));
    const rootTie = isRoot ? (chain.near.find(hasChild) ?? chain.near[0]) : undefined;

    // Partners who cannot stand together get a knot in a slot of its own beside one of them.
    const slotsBefore = order.map(() => [] as [number, number][]);
    const slotsAfter = order.map(() => [] as [number, number][]);
    for (const pair of chain.far) {
      const [first, last] = pair.map((i) => place.get(i) as number).sort((a, b) => a - b);
      if (!joined[last - 1]) slotsBefore[last].push(pair);
      else if (!joined[last]) slotsAfter[last].push(pair);
      else if (first > 0 && !joined[first - 1]) slotsBefore[first].push(pair);
      else slotsAfter[last].push(pair);
    }

    const slot = WOOD.channel * k;
    const addFar = (pair: [number, number], offset: number, beside: number) => {
      const far = pair[0] === beside ? pair[1] : pair[0];
      tieOf.set(pairKey(...pair), { pair, key: pairKey(...pair), knot: { block, offset }, row, far });
    };
    let at = 0;
    order.forEach((i, n) => {
      for (const pair of slotsBefore[n]) {
        addFar(pair, at + slot / 2, i);
        at += slot;
      }
      blockOf[i] = block;
      spotOf[i] = { block, offset: at + cellWidth / 2 };
      at += cellWidth;
      for (const pair of slotsAfter[n]) {
        addFar(pair, at + slot / 2, i);
        at += slot;
      }
      if (n + 1 === order.length) return;
      if (!joined[n]) {
        at += gapX;
        return;
      }
      const pair = chain.near.find((p) => p.includes(i) && p.includes(order[n + 1])) as [number, number];
      const gap = pair === rootTie ? Math.max(size.coupleGap, width * 0.5 + 6 * k) : size.coupleGap;
      tieOf.set(pairKey(...pair), { pair, key: pairKey(...pair), knot: { block, offset: at + gap / 2 }, row });
      at += gap;
    });
    block.width = at;

    if (isRoot) {
      const spot = rootTie ? (tieOf.get(pairKey(...rootTie)) as Tie).knot : spotOf[order[0]];
      trunkAt.push({ block, spot, members: [...order].sort((a, b) => a - b), row, width });
    }
    return block;
  }

  /** Where an arm that goes under other people leaves its own cell. */
  function lowStart(tie: Tie): number {
    const x = spotX(spotOf[tie.far as number]);
    return x + Math.sign(spotX(tie.knot) - x) * cellWidth * 0.34;
  }

  function shortArm(i: number, knot: Point): CurvePath {
    const x = spotX(spotOf[i]);
    const sag = cellHeight * 0.05;
    const reach = knot.x - x;
    return [{ x, y: knot.y + sag }, { x: x + reach * 0.36, y: knot.y + sag }, { x: x + reach * 0.7, y: knot.y + sag * 0.2 }, knot];
  }

  /** Down behind their own cell, along under the row, and up to the knot. */
  function dip(tie: Tie, knot: Point): CurvePath {
    const start = { x: spotX(spotOf[tie.far as number]), y: knot.y };
    const down = lowStart(tie);
    const foot = rowFoot(tie.row);
    const lane = laneY(tie.row, (armNet.get(tie) as Net).lane);
    const side = Math.sign(knot.x - down);
    const r = Math.min(Math.abs(knot.x - down) / 2, radius * 0.5);
    const [a, b] = [down + side * r, knot.x - side * r];
    return [
      start,
      { x: start.x, y: start.y + (foot - start.y) * 0.75 },
      { x: down, y: start.y + (foot - start.y) * 0.55 },
      { x: down, y: foot },
      { x: down, y: foot + (lane - foot) * 0.6 },
      { x: down + side * r * 0.4, y: lane },
      { x: a, y: lane },
      { x: a + (b - a) / 3, y: lane },
      { x: a + ((b - a) * 2) / 3, y: lane },
      { x: b, y: lane },
      { x: knot.x - side * r * 0.4, y: lane },
      { x: knot.x, y: foot + (lane - foot) * 0.6 },
      { x: knot.x, y: foot },
      { x: knot.x, y: foot + (knot.y - foot) / 3 },
      { x: knot.x, y: foot + ((knot.y - foot) * 2) / 3 },
      knot,
    ];
  }

  /** Whether nobody and no wood stands in this strip down to the ground. */
  function isFree(strip: Box): boolean {
    const hits = (b: Box) => b.x < strip.x + strip.width && b.x + b.width > strip.x && b.y < strip.y + strip.height && b.y + b.height > strip.y;
    if (nodes.some((n) => hits({ x: n.x, y: n.y, ...cell }))) return false;
    const wood = [...limbs, ...couples.flatMap((c) => c.arms)];
    return !wood.some(({ path, box, startWidth }) => {
      if (!hits(box)) return false;
      for (let i = 1; i + 2 < path.length; i += 3) if (hits(boxOf(path.slice(i - 1, i + 3), startWidth))) return true;
      return false;
    });
  }

  /** The branch at the side for people who are not linked yet, filled from the ground up. */
  function shelfFor(waiting: string[]): { nodes: TreeNode[]; branches: CurvePath[]; box: Box } | null {
    if (waiting.length === 0) return null;
    const left = treeRight + gapX * 3;
    const width = shelfPerRow * cellWidth + (shelfPerRow - 1) * gapX;
    const placed = waiting.map((id, n): TreeNode => ({
      id,
      x: left + (n % shelfPerRow) * (cellWidth + gapX),
      y: ground - (Math.floor(n / shelfPerRow) + 1) * shelfStep,
      generation: -1,
    }));
    const branches: CurvePath[] = [];
    for (let foot = ground - gapY * 0.75; foot > ground - shelfHeight; foot -= shelfStep) {
      branches.push([
        { x: left - gapX, y: foot + gapY * 0.2 },
        { x: left + width * 0.3, y: foot - gapY * 0.1 },
        { x: left + width * 0.65, y: foot + gapY * 0.25 },
        { x: left + width, y: foot },
      ]);
    }
    return { nodes: placed, branches, box: { x: left - gapX, y: ground - shelfHeight, width: width + gapX, height: shelfHeight } };
  }
}

/** How many people grow from each person. Cousins who marry are counted from both sides, which only makes the wood thicker. */
function descendants({ children, generation, ids }: Family): number[] {
  const count = ids.map(() => 0);
  const eldestLast = ids.map((_, i) => i).sort((a, b) => generation[b] - generation[a]);
  for (const i of eldestLast) for (const c of children[i]) count[i] += 1 + count[c];
  return count;
}

type Chain = {
  /** Left to right. */
  order: number[];
  /** joined[i]: the person at i and the next one are partners standing together. */
  joined: boolean[];
  near: [number, number][];
  /** Partners who cannot stand together, because one of them already has a partner on each side. */
  far: [number, number][];
};

/** Lines up each set of partners so that as many as possible stand side by side, at most two for each person. */
function partnerChains(tree: number[], ties: [number, number][]): Chain[] {
  const line = new Map(tree.map((i) => [i, [i]]));
  const set = new Map(tree.map((i) => [i, new Set([i])]));
  const near: [number, number][] = [];
  const far: [number, number][] = [];
  for (const tie of ties) {
    const [a, b] = tie;
    const [p, q] = [line.get(a)!, line.get(b)!];
    const atEnd = (l: number[], i: number) => l[0] === i || l[l.length - 1] === i;
    if (p !== q && atEnd(p, a) && atEnd(q, b)) {
      const l = p[p.length - 1] === a ? p : [...p].reverse();
      const r = q[0] === b ? q : [...q].reverse();
      const both = [...l, ...r];
      for (const i of both) line.set(i, both);
      near.push(tie);
    } else far.push(tie);
    const [s, t] = [set.get(a)!, set.get(b)!];
    if (s !== t) {
      for (const i of t) {
        s.add(i);
        set.set(i, s);
      }
    }
  }
  return [...new Set(set.values())].map((group) => {
    const lines = [...new Set([...group].map((i) => line.get(i)!))].sort((a, b) => b.length - a.length);
    const wanted = new Set(far.flat());
    const order = lines.flatMap((l, n) => (n > 0 && !wanted.has(l[0]) && wanted.has(l[l.length - 1]) ? [...l].reverse() : l));
    const sameLine = (a: number, b: number) => line.get(a) === line.get(b);
    return {
      order,
      joined: order.map((i, n) => n + 1 < order.length && sameLine(i, order[n + 1])),
      near: near.filter(([a]) => group.has(a)),
      far: far.filter(([a]) => group.has(a)),
    };
  });
}
