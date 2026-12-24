// The drawn parts of the tree as short lists of paths: the wood, the leaves on it, the ground, the
// line a condition takes, and, from far away, a leaf for each person. Worked out once for a layout;
// the squares pick what touches them.

import { leaf as sprig, LEAF, seeded } from '../ui/art/shapes';
import {
  boxOf,
  curveD,
  limbD,
  pointsAlong,
  sapPath,
  trunkD,
  type Box,
  type Trace,
  type TreeLayout,
} from './banyan';
import type { Square } from './drawn';

/** Which colour a piece is painted in. The names are the theme's, but `gap`, which is the background. */
export type Tone =
  | 'bark' | 'barkShade' | 'gap' | 'foliage2' | 'foliage3' | 'glow'
  | 'kin' | 'text' | 'leafChild' | 'leafAdult' | 'leafElder';

export type Piece = {
  d: string;
  box: Box;
  tone: Tone;
  /** Drawn as a line this wide; without it the shape is filled. */
  line?: number;
  /** Dots instead of a line. */
  dots?: boolean;
  faint?: boolean;
};

/** A colour part of the way to another, as one solid colour: see-through paint would show where two squares lap. */
export function mixed(colour: string, into: string, share: number): string {
  const parts = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const [a, b] = [parts(colour), parts(into)];
  return `#${a.map((n, i) => Math.round(n * share + b[i] * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
}

/** Empty space round the family that belongs to the picture: hanging roots at the sides, ground below. */
export const MARGIN = { side: 72, top: 24, ground: 56 };

export function areaOf(layout: Pick<TreeLayout, 'width' | 'height'>): Box {
  return {
    x: -MARGIN.side,
    y: -MARGIN.top,
    width: layout.width + MARGIN.side * 2,
    height: layout.height + MARGIN.top + MARGIN.ground,
  };
}

/** Up to this many times as wide as the family alone, the branch of people not linked yet is shown with it. */
const WITH_SHELF = 1.6;

/** What "the whole tree" shows: everybody, unless a long branch of unlinked people would make the family tiny. */
export function wholeOf({ bounds, shelf }: Pick<TreeLayout, 'bounds' | 'shelf'>): Box {
  if (shelf === null) return bounds;
  const [x, y] = [Math.min(bounds.x, shelf.box.x), Math.min(bounds.y, shelf.box.y)];
  const width = Math.max(bounds.x + bounds.width, shelf.box.x + shelf.box.width) - x;
  const height = Math.max(bounds.y + bounds.height, shelf.box.y + shelf.box.height) - y;
  return width <= bounds.width * WITH_SHELF ? { x, y, width, height } : bounds;
}

const touch = (a: Box, b: Box) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

const LEAF_EVERY = 105;

/** A few leaves along a piece of wood, the same ones every time. */
function leavesOn(path: Parameters<typeof pointsAlong>[0], width: number, k: number, seed: number): Piece[] {
  const points = pointsAlong(path, 8);
  const random = seeded(seed);
  const pieces: Piece[] = [];
  let since = LEAF_EVERY * k * (0.3 + random() * 0.5);
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    since -= length;
    if (since > 0 || length < 0.5) continue;
    since = LEAF_EVERY * k * (0.7 + random() * 0.6);
    const side = random() < 0.5 ? -1 : 1;
    const [dx, dy] = [(b.x - a.x) / length, (b.y - a.y) / length];
    const [x, y] = [b.x - dy * side * width * 0.4, b.y + dx * side * width * 0.4];
    const long = (13 + random() * 7) * k;
    // Away from the wood, leaning a little towards where it is growing.
    const angle = (Math.atan2(-dy * side * 1.4 + dx, -(dx * side * 1.4 + dy)) * 180) / Math.PI + (random() - 0.5) * 30;
    pieces.push({ d: sprig(x, y, long, angle, 0.4), box: { x: x - long, y: y - long, width: long * 2, height: long * 2 }, tone: 'foliage3' });
  }
  return pieces;
}

/** Families whose limbs pass each other: only there a thin gap is left round the wood, so the eye can follow each. */
function crossing(layout: TreeLayout): Set<string> {
  const found = new Set<string>();
  const { limbs } = layout;
  for (let i = 0; i < limbs.length; i++) {
    for (let j = i + 1; j < limbs.length; j++) {
      if (limbs[i].family === limbs[j].family || !touch(limbs[i].box, limbs[j].box)) continue;
      found.add(limbs[i].family);
      found.add(limbs[j].family);
    }
  }
  return found;
}

const middleOf = (layout: TreeLayout, id: string) => {
  const node = layout.nodes.find((n) => n.id === id);
  return node && node.x + layout.cell.width / 2;
};

/**
 * All the wood, or only the limbs in `only` (with the arms that lead to them), for lighting one
 * person's near family. `faceY` is how far down a cell the middle of a face is.
 */
export function woodOf(layout: TreeLayout, faceY: number, only?: { limbs: ReadonlySet<string>; couples: ReadonlySet<string> }): Piece[] {
  const k = layout.cell.width / 80;
  const pieces: Piece[] = [];
  const whole = only === undefined;
  const limbs = whole ? layout.limbs : layout.limbs.filter((l) => only.limbs.has(l.key));
  const couples = whole ? layout.couples : layout.couples.filter((c) => only.couples.has(c.key));

  if (whole) pieces.push(...hangingRoots(layout, k));

  const gaps = whole ? crossing(layout) : new Set<string>();
  const families = [...new Set(limbs.map((l) => l.family))];
  families.forEach((family) => {
    const own = limbs.filter((l) => l.family === family);
    if (gaps.has(family)) {
      for (const l of own) {
        const line = 7 * k;
        pieces.push({ d: limbD(l), box: grow(l.box, line), tone: 'gap', line });
      }
    }
    for (const l of own) {
      pieces.push({ d: limbD(l), box: l.box, tone: 'bark' });
      pieces.push(stem(l.path[l.path.length - 1], middleOf(layout, l.childId) ?? l.path[l.path.length - 1].x, layout, faceY, l.endWidth, l.childId));
    }
  });

  for (const trunk of whole ? layout.trunks : []) {
    const { x, topY, bottomY, width, topWidth, grounded } = trunk;
    const reach = grounded ? width * 2 : width;
    pieces.push({ d: trunkD(trunk), box: { x: x - reach, y: topY, width: reach * 2, height: bottomY - topY }, tone: 'bark' });
    if (trunk.ids.length === 1) pieces.push(stem({ x, y: topY }, x, layout, faceY, topWidth, trunk.ids[0]));
    if (grounded && bottomY - topY > 40 * k) {
      const path = [
        { x: x + topWidth * 0.12, y: topY + (bottomY - topY) * 0.3 },
        { x: x + topWidth * 0.2, y: topY + (bottomY - topY) * 0.5 },
        { x: x - topWidth * 0.02, y: topY + (bottomY - topY) * 0.7 },
        { x: x + topWidth * 0.14, y: bottomY - 6 * k },
      ];
      pieces.push({ d: curveD(path), box: boxOf(path, 3 * k), tone: 'barkShade', line: 3 * k, faint: true });
    }
  }

  for (const couple of couples) {
    for (const arm of couple.arms) pieces.push({ d: limbD(arm), box: arm.box, tone: 'bark' });
  }
  if (whole) limbs.forEach((l, i) => pieces.push(...leavesOn(l.path, l.endWidth, k, i * 131 + 7)));

  // Two figs where a couple is joined.
  for (const { knot } of couples) {
    const r = 4.4 * k;
    const fig = (x: number) => `M${x - r} ${knot.y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
    pieces.push({ d: fig(knot.x - r * 0.9) + fig(knot.x + r * 0.9), box: { x: knot.x - r * 2, y: knot.y - r, width: r * 4, height: r * 2 }, tone: 'glow' });
  }

  for (const branch of whole ? (layout.shelf?.branches ?? []) : []) {
    pieces.push({ d: limbD({ path: branch, startWidth: 5 * k, endWidth: 9 * k }), box: boxOf(branch, 9 * k), tone: 'bark' });
    pieces.push(...leavesOn(branch, 8 * k, k, 991));
  }
  return pieces;
}

const grow = (box: Box, by: number): Box => ({ x: box.x - by, y: box.y - by, width: box.width + by * 2, height: box.height + by * 2 });

/** From the foot of a cell up behind the face. A name plate covers it; without one it holds the leaf up. */
function stem(from: { x: number; y: number }, toX: number, layout: TreeLayout, faceY: number, width: number, id: string): Piece {
  const top = (layout.nodes.find((n) => n.id === id)?.y ?? from.y - faceY) + faceY;
  const rise = from.y - top;
  const path = [from, { x: from.x, y: from.y - rise * 0.4 }, { x: toX, y: top + rise * 0.5 }, { x: toX, y: top }];
  return { d: limbD({ path, startWidth: width, endWidth: width * 0.8 }), box: boxOf(path, width), tone: 'bark' };
}

/** The roots a banyan lets down from its crown, at both sides, where they cannot be taken for a link. */
function hangingRoots(layout: TreeLayout, k: number): Piece[] {
  const random = seeded(layout.nodes.length * 17 + 5);
  const { bounds } = layout;
  if (bounds.height < layout.cell.height * 1.8) return [];
  const right = bounds.x + bounds.width;
  return [bounds.x - 22, bounds.x - 38, bounds.x - 60, right + 20, right + 41].map((x, i): Piece => {
    const top = bounds.y + bounds.height * (0.05 + random() * 0.25);
    const foot = i % 3 === 2 ? bounds.y + bounds.height * (0.6 + random() * 0.2) : layout.height + 4;
    const sway = () => x + (random() - 0.5) * 16;
    const path = [{ x, y: top }, { x: sway(), y: top + (foot - top) * 0.33 }, { x: sway(), y: top + (foot - top) * 0.66 }, { x: x + 3, y: foot }];
    return { d: curveD(path), box: boxOf(path, 6 * k), tone: 'bark', line: 2.2 * k, faint: true };
  });
}

/** The low rise the trunks stand on. Beyond the picture the screen carries on in the same colour. */
export function groundOf(layout: TreeLayout): Piece[] {
  const { x: left, width } = areaOf(layout);
  const [right, y] = [left + width, layout.height];
  const waves = Math.max(1, Math.round(width / 420));
  const step = width / waves;
  let d = `M${left} ${y}`;
  for (let i = 0; i < waves; i++) d += `c${step * 0.3} -9 ${step * 0.7} -9 ${step} 0`;
  d += `V${y + MARGIN.ground}H${left}Z`;
  return [{ d, box: { x: left, y: y - 9, width: right - left, height: MARGIN.ground + 9 }, tone: 'foliage2' }];
}

/** The lit line of a condition: full where it is noted for the person, dots where it is in their family. */
export function sapOf(layout: TreeLayout, trace: Trace): Piece[] {
  const k = layout.cell.width / 80;
  const has = new Set(trace.has);
  const [casing, line] = [8.5 * k, 5.2 * k];
  const under: Piece[] = [];
  const over: Piece[] = [];
  const add = (path: Parameters<typeof curveD>[0], dots: boolean) => {
    const [d, box] = [curveD(path), boxOf(path, casing)];
    under.push({ d, box, tone: 'gap', line: casing });
    over.push({ d, box, tone: 'kin', line, dots });
  };
  for (const step of trace.steps) {
    const sap = sapPath(layout, step);
    if (sap === null) continue;
    for (const arm of sap.arms) add(arm.path, !has.has(arm.id));
    add(sap.limb, !step.has);
  }
  return [...under, ...over];
}

/** How a leaf is marked: `has` and `family` for the condition being shown, `you` for you. */
export type LeafLook = { tone: Tone; ring?: 'has' | 'family' | 'you' };

/** People as leaves in the colour of their age, for when the tree is too small for faces. */
export function leavesOf(layout: TreeLayout, faceY: number, leafWidth: number, lookOf: (id: string) => LeafLook | null): Piece[] {
  const size = leafWidth * 1.2;
  const line = size * 0.16;
  const rings: Piece[] = [];
  const leaves: Piece[] = [];
  for (const n of layout.nodes) {
    const look = lookOf(n.id);
    if (look === null) continue;
    const [x, y] = [n.x + layout.cell.width / 2 - size / 2, n.y + faceY - size * 0.55];
    const box = { x, y, width: size, height: size };
    const d = placed(LEAF, x, y, size / 100);
    // A ring all the way round, or only a thin one for "in the family": not told by colour alone.
    if (look.ring) {
      rings.push({ d, box: grow(box, line), tone: look.ring === 'you' ? 'text' : 'kin', line: look.ring === 'family' ? line : line * 2 });
    }
    leaves.push({ d, box, tone: look.tone });
    if (look.ring === 'has') leaves.push({ d: placed(LEAF, x + size * 0.3, y + size * 0.32, size / 250), box, tone: 'kin' });
  }
  return [...rings, ...leaves];
}

/** A path moved and scaled: only for ones written with M, C and Z and plain coordinates. */
function placed(d: string, x: number, y: number, s: number): string {
  let across = false;
  return d.replace(/-?\d+(?:\.\d+)?/g, (n) => {
    across = !across;
    return `${Math.round((Number(n) * s + (across ? x : y)) * 10) / 10}`;
  });
}

/** The pieces that touch a square, with neighbours that look alike joined, so a square costs a few shapes. */
export function piecesIn(pieces: readonly Piece[], square: Square): Piece[] {
  const joined: Piece[] = [];
  for (const piece of pieces) {
    if (!touch(piece.box, square)) continue;
    const last = joined[joined.length - 1];
    if (last && last.tone === piece.tone && last.line === piece.line && last.dots === piece.dots && last.faint === piece.faint) {
      joined[joined.length - 1] = { ...last, d: last.d + piece.d };
    } else joined.push(piece);
  }
  return joined;
}

/** From the top of the highest piece to the foot of the lowest. */
export function spanOf(pieces: readonly Piece[]): { top: number; bottom: number } | null {
  if (pieces.length === 0) return null;
  return { top: Math.min(...pieces.map((p) => p.box.y)), bottom: Math.max(...pieces.map((p) => p.box.y + p.box.height)) };
}
