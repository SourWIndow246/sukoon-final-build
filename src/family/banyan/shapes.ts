// Turns the layout's curves into points, boxes and SVG path strings.

import type { TraceStep } from './trace';
import type { Box, CurvePath, Point, TreeLayout, TreeLimb, TreeTrunk } from './types';

const show = (n: number) => String(Math.round(n * 10) / 10 || 0);
const pair = (p: Point) => `${show(p.x)} ${show(p.y)}`;

/** Points along the curves, `perCurve` steps for each, the first and last included. */
export function pointsAlong(path: CurvePath, perCurve = 16): Point[] {
  const points = [path[0]];
  for (let i = 1; i + 2 < path.length; i += 3) {
    const [a, b, c, d] = [path[i - 1], path[i], path[i + 1], path[i + 2]];
    for (let s = 1; s <= perCurve; s++) {
      const t = s / perCurve;
      const u = 1 - t;
      const [p, q, r, v] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      points.push({ x: p * a.x + q * b.x + r * c.x + v * d.x, y: p * a.y + q * b.y + r * c.y + v * d.y });
    }
  }
  return points;
}

/** A box around the path and its wood. Control points are counted too, so it is never too small. */
export function boxOf(path: CurvePath, width: number): Box {
  const xs = path.map((p) => p.x);
  const ys = path.map((p) => p.y);
  const x = Math.min(...xs) - width / 2;
  const y = Math.min(...ys) - width / 2;
  return { x, y, width: Math.max(...xs) + width / 2 - x, height: Math.max(...ys) + width / 2 - y };
}

/** The middle line of a path, for a stroke. */
export function curveD(path: CurvePath): string {
  let d = `M${pair(path[0])}`;
  for (let i = 1; i + 2 < path.length; i += 3) d += `C${pair(path[i])} ${pair(path[i + 1])} ${pair(path[i + 2])}`;
  return d;
}

/** The outline of a piece of wood that gets thinner along its path, with round ends. */
export function limbD(wood: Pick<TreeLimb, 'path' | 'startWidth' | 'endWidth'>): string {
  const points = pointsAlong(wood.path, 10).filter((p, i, all) => i === 0 || p.x !== all[i - 1].x || p.y !== all[i - 1].y);
  const lengths = points.map((p, i) => (i === 0 ? 0 : Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y)));
  const total = lengths.reduce((sum, l) => sum + l, 0) || 1;
  const left: string[] = [];
  const right: string[] = [];
  let done = 0;
  points.forEach((p, i) => {
    done += lengths[i];
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    const half = (wood.startWidth + (wood.endWidth - wood.startWidth) * (done / total)) / 2;
    const nx = (-(after.y - before.y) / length) * half;
    const ny = ((after.x - before.x) / length) * half;
    left.push(pair({ x: p.x + nx, y: p.y + ny }));
    right.push(pair({ x: p.x - nx, y: p.y - ny }));
  });
  const [r0, r1] = [show(wood.startWidth / 2), show(wood.endWidth / 2)];
  right.reverse();
  return `M${left.join('L')}A${r1} ${r1} 0 0 0 ${right[0]}L${right.slice(1).join('L')}A${r0} ${r0} 0 0 0 ${left[0]}Z`;
}

/** A trunk with its roots spreading on the ground, or short hanging roots when it does not reach it. */
export function trunkD(trunk: TreeTrunk): string {
  const { x, topY, bottomY, width, topWidth } = trunk;
  const height = bottomY - topY;
  if (!trunk.grounded) {
    return [-0.32, 0.02, 0.34]
      .map((side, i) => {
        const at = x + side * topWidth;
        const end = topY + height * [0.78, 1, 0.68][i];
        const path = [
          { x: at, y: topY },
          { x: at, y: topY + (end - topY) * 0.4 },
          { x: at + side * 6, y: topY + (end - topY) * 0.6 },
          { x: at + side * 4, y: end },
        ];
        return limbD({ path, startWidth: topWidth * 0.3, endWidth: topWidth * 0.12 });
      })
      .join('');
  }
  const [t, w] = [topWidth / 2, width / 2];
  const flare = Math.min(height * 0.4, width * 0.6);
  const p = (px: number, py: number) => pair({ x: x + px, y: py });
  return (
    `M${p(-t, topY)}C${p(-t, topY + height * 0.4)} ${p(-w * 0.8, bottomY - flare * 1.6)} ${p(-w, bottomY - flare * 0.6)}` +
    `C${p(-w * 1.15, bottomY - flare * 0.2)} ${p(-w * 1.5, bottomY - flare * 0.1)} ${p(-w * 2, bottomY)}L${p(w * 2, bottomY)}` +
    `C${p(w * 1.5, bottomY - flare * 0.1)} ${p(w * 1.15, bottomY - flare * 0.2)} ${p(w, bottomY - flare * 0.6)}` +
    `C${p(w * 0.8, bottomY - flare * 1.6)} ${p(t, topY + height * 0.4)} ${p(t, topY)}Z`
  );
}

export type Sap = {
  /** One unbroken line from each parent it comes through, over the knot, to the child. */
  lines: CurvePath[];
  /** The same in pieces: each parent's arm up to the knot (none for an only parent), then the limb. */
  arms: { id: string; path: CurvePath }[];
  limb: CurvePath;
};

/** The line to light for one step of a trace, or null when the limb is not in this layout. */
export function sapPath(layout: TreeLayout, step: Pick<TraceStep, 'key' | 'parentIds'>): Sap | null {
  const limb = layout.limbs.find((l) => l.key === step.key);
  if (!limb) return null;
  const couple = limb.parentIds.length === 2 ? layout.couples.find((c) => limb.parentIds.every((id) => c.ids.includes(id))) : undefined;
  const arms = (couple?.arms ?? []).filter((a) => step.parentIds.includes(a.id)).map(({ id, path }) => ({ id, path }));
  const lines = arms.length > 0 ? arms.map((a) => [...a.path, ...limb.path.slice(1)]) : [limb.path];
  return { lines, arms, limb: limb.path };
}
