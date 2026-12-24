// The paths of the limbs. Between two rows each family gets its own lane, so no two families share
// a line, and a limb only moves sideways inside that gap, so it never goes behind anybody.

import type { CurvePath, Point } from './types';

/** One family's ends in one gap between rows: x of the ends at the lower and the upper side. */
export type Net = { low: number[]; high: number[]; lane: number };

/** Gives every net a lane, 0 being the lowest, and returns how many lanes the gap needs. `bend` is how wide a corner is. */
export function assignLanes(nets: Net[], margin: number, bend: number): number {
  const spans = nets.map((n) => {
    const xs = [...n.low, ...n.high];
    return { net: n, from: Math.min(...xs), to: Math.max(...xs) };
  });
  const bent = spans.filter((s) => s.to - s.from >= 1);
  const inside = (xs: number[], s: { from: number; to: number }) => xs.filter((x) => x > s.from - margin && x < s.to + margin).length;

  // One family going up and another coming down at nearly the same place would lie on each other: worse than any crossing.
  const sameLine = (low: number[], high: number[]) => (low.some((x) => high.some((y) => Math.abs(x - y) < bend)) ? 1000 : 0);

  // For each pair in each other's way: which one should be lower, and how much it matters.
  const meets = bent.map(() => new Set<number>());
  const wants = bent.map(() => new Map<number, number>()); // wants[i].get(j): crossings saved with j below i
  for (let i = 0; i < bent.length; i++) {
    for (let j = i + 1; j < bent.length; j++) {
      const [a, b] = [bent[i], bent[j]];
      if (a.from > b.to + margin || b.from > a.to + margin) continue;
      meets[i].add(j);
      meets[j].add(i);
      const aAbove = inside(a.net.low, b) + inside(b.net.high, a) + sameLine(a.net.low, b.net.high);
      const bAbove = inside(b.net.low, a) + inside(a.net.high, b) + sameLine(b.net.low, a.net.high);
      if (aAbove < bAbove) wants[i].set(j, bAbove - aAbove);
      if (bAbove < aAbove) wants[j].set(i, aAbove - bAbove);
    }
  }

  // From the lowest up: next is whoever is waiting for the least.
  const left = new Set(bent.map((_, i) => i));
  const waiting = wants.map((w) => [...w.values()].reduce((sum, v) => sum + v, 0));
  const placed = new Set<number>();
  let lanes = 1;
  while (left.size > 0) {
    let next = -1;
    for (const i of left) if (next < 0 || waiting[i] < waiting[next] || (waiting[i] === waiting[next] && bent[i].from < bent[next].from)) next = i;
    left.delete(next);
    let lane = 0;
    for (const j of meets[next]) if (placed.has(j)) lane = Math.max(lane, bent[j].net.lane + 1);
    bent[next].net.lane = lane;
    lanes = Math.max(lanes, lane + 1);
    placed.add(next);
    for (const i of left) waiting[i] -= wants[i].get(next) ?? 0;
  }
  return lanes;
}

/** One move sideways: up from `low`, along the lane, up to `high`. */
export type Bend = { fromY: number; lane: number; toX: number; toY: number };

/** A limb from `start` through its bends. Between two bends it goes straight up. */
export function route(start: Point, bends: Bend[], radius: number, sway: number): CurvePath {
  const path: CurvePath = [start];
  let at = start;
  const curve = (a: Point, b: Point, end: Point) => {
    path.push(a, b, end);
    at = end;
  };
  const straightTo = (y: number) => {
    const rise = y - at.y;
    if (Math.abs(rise) > 0.01) curve({ x: at.x, y: at.y + rise / 3 }, { x: at.x, y: at.y + (rise * 2) / 3 }, { x: at.x, y });
  };
  for (const { fromY, lane, toX, toY } of bends) {
    straightTo(fromY);
    const dx = toX - at.x;
    const x0 = at.x;
    if (Math.abs(dx) < radius * 0.75) {
      // A short reach: one soft S.
      const rise = toY - at.y;
      curve({ x: x0, y: at.y + rise * 0.6 }, { x: toX, y: at.y + rise * 0.5 }, { x: toX, y: toY });
      continue;
    }
    const side = Math.sign(dx);
    const r = Math.min(Math.abs(dx) / 2, radius);
    // The less room there is to run along the lane, the more the limb leans through it.
    const lean = Math.max(0, 0.8 * (1 - Math.abs(dx) / 2 / radius)) * r * 0.5;
    const run = Math.abs(dx) - 2 * r;
    // A long run climbs a little, so wood never looks ruled.
    const climb = Math.min(sway, run * 0.05);
    const inX = x0 + side * r;
    const outX = toX - side * r;
    // Corners stay round however far away the lane is: a long lean would lie along a neighbour.
    straightTo(Math.min(at.y, lane + climb + radius * 1.3));
    const cornerY = Math.max(toY, lane - climb - radius);
    curve(
      { x: x0, y: lane + (at.y - lane) * 0.4 },
      { x: inX - side * r * 0.5, y: Math.min(at.y, lane + climb + lean) },
      { x: inX, y: lane + climb },
    );
    if (run > 0.5) {
      curve({ x: inX + (side * run) / 3, y: lane + climb }, { x: outX - (side * run) / 3, y: lane - climb }, { x: outX, y: lane - climb });
    }
    curve(
      { x: outX + side * r * 0.5, y: Math.max(toY, lane - climb - lean) },
      { x: toX, y: cornerY + (lane - cornerY) * 0.6 },
      { x: toX, y: cornerY },
    );
    straightTo(toY);
  }
  return path;
}
