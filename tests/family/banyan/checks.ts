// What must hold for every drawn family. Each check returns the problems it finds, in words.

import { pointsAlong, type TreeLayout, type TreePerson, type TreeSize } from '../../../src/family/banyan';

export const SIZE: TreeSize = { cellWidth: 104, cellHeight: 132, coupleGap: 14, gapX: 20, gapY: 40 };

export function overlaps(layout: TreeLayout): string[] {
  const { nodes, cell } = layout;
  const bad: string[] = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const [a, b] = [nodes[i], nodes[j]];
      if (Math.abs(a.x - b.x) < cell.width - 0.01 && Math.abs(a.y - b.y) < cell.height - 0.01) bad.push(`${a.id} on ${b.id}`);
    }
  }
  return bad;
}

/** Couples with someone else between them, or not in the same row. */
export function apart(layout: TreeLayout): string[] {
  const at = new Map(layout.nodes.map((n) => [n.id, n]));
  return layout.couples.flatMap(({ ids: [a, b] }) => {
    const [p, q] = [at.get(a)!, at.get(b)!];
    const between = layout.nodes.some((n) => n.y === p.y && n.x > Math.min(p.x, q.x) && n.x < Math.max(p.x, q.x));
    return p.y !== q.y || between ? [`${a} and ${b}`] : [];
  });
}

/** Limbs and arms whose wood goes behind someone who is neither the parent nor the child. */
export function behindSomeone(layout: TreeLayout): string[] {
  const { nodes, cell } = layout;
  const wood = [
    ...layout.limbs.map((l) => ({ name: l.key, own: [...l.parentIds, l.childId], path: l.path, half: Math.min(l.startWidth, l.endWidth) / 2 })),
    ...layout.couples.flatMap((c) => c.arms.map((a) => ({ name: `${c.key} ${a.id}`, own: c.ids as string[], path: a.path, half: a.endWidth / 2 }))),
  ];
  const bad = new Set<string>();
  for (const { name, own, path, half } of wood) {
    for (const p of pointsAlong(path, 24)) {
      for (const n of nodes) {
        if (own.includes(n.id)) continue;
        if (p.x + half > n.x && p.x - half < n.x + cell.width && p.y + half > n.y && p.y - half < n.y + cell.height) bad.add(`${name} behind ${n.id}`);
      }
    }
  }
  for (const t of layout.trunks) {
    for (const n of nodes) {
      if (t.ids.includes(n.id)) continue;
      if (t.x + t.width / 2 > n.x && t.x - t.width / 2 < n.x + cell.width && t.topY < n.y + cell.height && t.bottomY > n.y) bad.add(`trunk ${t.key} behind ${n.id}`);
    }
  }
  return [...bad];
}

/** Pairs of families whose wood runs along the same line, instead of only crossing it. */
export function sharedLines(layout: TreeLayout, longest = 24): string[] {
  const steps = layout.limbs.map((l) => ({ limb: l, half: Math.min(l.startWidth, l.endWidth) / 2, pts: pointsAlong(l.path, 12) }));
  const bad: string[] = [];
  for (let i = 0; i < steps.length; i++) {
    for (let j = i + 1; j < steps.length; j++) {
      const [a, b] = [steps[i], steps[j]];
      if (a.limb.family === b.limb.family || a.limb.childId === b.limb.childId) continue;
      if (!touch(a.limb.box, b.limb.box)) continue;
      let shared = 0;
      for (let s = 1; s < a.pts.length; s++) {
        const [p, q] = [a.pts[s - 1], a.pts[s]];
        const length = Math.hypot(q.x - p.x, q.y - p.y);
        const box = b.limb.box;
        if (length === 0 || p.x < box.x || p.x > box.x + box.width || p.y < box.y || p.y > box.y + box.height) continue;
        const near = b.pts.some((v, t) => {
          if (t === 0) return false;
          const u = b.pts[t - 1];
          const other = Math.hypot(v.x - u.x, v.y - u.y);
          if (other === 0 || distance(p, u, v) > (a.half + b.half) * 0.7) return false;
          return Math.abs(((q.x - p.x) * (v.x - u.x) + (q.y - p.y) * (v.y - u.y)) / (length * other)) > 0.94;
        });
        if (near) shared += length;
      }
      if (shared > longest) bad.push(`${a.limb.key} with ${b.limb.key} for ${Math.round(shared)}`);
    }
  }
  return bad;
}

type Box = { x: number; y: number; width: number; height: number };
const touch = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

function distance(p: { x: number; y: number }, u: { x: number; y: number }, v: { x: number; y: number }): number {
  const [dx, dy] = [v.x - u.x, v.y - u.y];
  const t = Math.max(0, Math.min(1, ((p.x - u.x) * dx + (p.y - u.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - u.x - t * dx, p.y - u.y - t * dy);
}

/** Limbs that start or end in the wrong place, or grow downwards. */
export function looseEnds(layout: TreeLayout): string[] {
  const at = new Map(layout.nodes.map((n) => [n.id, n]));
  const { width, height } = layout.cell;
  return layout.limbs.flatMap((l) => {
    const child = at.get(l.childId)!;
    const start = l.path[0];
    const end = l.path[l.path.length - 1];
    const bad: string[] = [];
    if (Math.abs(end.x - (child.x + width / 2)) > width * 0.35 || end.y > child.y + height || end.y < child.y + height * 0.8) bad.push(`${l.key} misses the child`);
    const couple = layout.couples.find((c) => l.parentIds.length === 2 && l.parentIds.every((id) => c.ids.includes(id)));
    if (l.parentIds.length === 2 && (!couple || Math.hypot(start.x - couple.knot.x, start.y - couple.knot.y) > 1)) bad.push(`${l.key} misses the knot`);
    if (l.parentIds.length === 1) {
      const parent = at.get(l.parentIds[0])!;
      if (start.x < parent.x || start.x > parent.x + width || start.y < parent.y || start.y > parent.y + height) bad.push(`${l.key} misses the parent`);
    }
    for (const id of l.parentIds) if (at.get(id)!.y <= child.y) bad.push(`${id} is not below ${l.childId}`);
    return bad;
  });
}

/** Crossings between families, counted from where limbs start and end in each pair of rows. */
export function crossings(layout: TreeLayout): number {
  const at = new Map(layout.nodes.map((n) => [n.id, n]));
  const ends = layout.limbs.map((l) => ({ family: l.family, from: l.path[0].x, to: at.get(l.childId)!.x + layout.cell.width / 2, row: at.get(l.childId)!.generation }));
  let count = 0;
  for (let i = 0; i < ends.length; i++) {
    for (let j = i + 1; j < ends.length; j++) {
      const [a, b] = [ends[i], ends[j]];
      if (a.row === b.row && a.family !== b.family && (a.from - b.from) * (a.to - b.to) < 0) count++;
    }
  }
  return count;
}

/** Numbers that are NaN or endless, by where they are. Every other check compares, and a comparison with NaN is never true. */
export function notFinite(value: unknown, where = 'layout'): string[] {
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [`${where} is ${value}`];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, inner]) => notFinite(inner, `${where}.${key}`));
}

/** Pairs of brothers and sisters, next to each other by birth, where the younger one stands further left. */
export function outOfBirthOrder(people: TreePerson[], layout: TreeLayout): string[] {
  const at = new Map(layout.nodes.map((n) => [n.id, n]));
  const born = new Map(people.map((p, i) => [p.id, (p.bornOrder ?? 1e6) * 1e6 + i]));
  const families = new Map<string, string[]>();
  for (const l of layout.limbs) families.set(l.family, [...(families.get(l.family) ?? []), l.childId]);
  return [...families.values()].flatMap((ids) => {
    const eldestFirst = [...ids].sort((a, b) => born.get(a)! - born.get(b)!);
    return eldestFirst.flatMap((id, i) => (i > 0 && at.get(id)!.x < at.get(eldestFirst[i - 1])!.x ? [`${id} left of ${eldestFirst[i - 1]}`] : []));
  });
}

/** Everything that must hold, for one family. */
export function problems(people: TreePerson[], layout: TreeLayout): string[] {
  const bad = [...notFinite(layout), ...overlaps(layout), ...behindSomeone(layout), ...sharedLines(layout), ...looseEnds(layout)];
  const ids = new Set(people.map((p) => p.id));
  if (layout.nodes.length !== ids.size || new Set(layout.nodes.map((n) => n.id)).size !== ids.size) bad.push('someone is missing or drawn twice');
  const right = layout.width + 0.01;
  const foot = layout.height + 0.01;
  for (const n of layout.nodes) if (n.x < -0.01 || n.y < -0.01 || n.x + layout.cell.width > right || n.y + layout.cell.height > foot) bad.push(`${n.id} is outside`);
  const { bounds } = layout;
  const wood = [
    ...layout.limbs.map((l) => ({ name: l.key, box: l.box })),
    ...layout.couples.flatMap((c) => c.arms.map((a) => ({ name: `arm ${a.id} of ${c.key}`, box: a.box }))),
    ...layout.trunks.map((t) => ({ name: `trunk ${t.key}`, box: { x: t.x - t.width / 2, y: t.topY, width: t.width, height: t.bottomY - t.topY } })),
  ];
  for (const { name, box } of wood) {
    if (box.x < -0.01 || box.y < -0.01 || box.x + box.width > right || box.y + box.height > foot) bad.push(`${name} is outside`);
    if (box.x < bounds.x - 0.01 || box.x + box.width > bounds.x + bounds.width + 0.01) bad.push(`${name} is outside the bounds`);
  }
  if (layout.generations.reduce((sum, g) => sum + g.size, 0) + layout.unlinked.length !== ids.size) bad.push('the generations do not add up');
  return bad;
}
