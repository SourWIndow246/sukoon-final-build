// Where each person's box goes in the family-tree flowchart, and the lines between them. Pure:
// the screen draws what this returns.
//
// Rows are the generations from familyLayers, eldest at the top, with every parent in the row just
// above their children. In a row, each person sits as close as they can under the middle of their
// parents, a parent with no parents in the app sits beside their partner,
// people with no links come last, and boxes never overlap. Each set of parents and their children share one bar: a line goes down
// from every parent to the bar, along it, and down from it to every child.

import { familyLayers } from '../domain/family';
import type { Member } from '../domain/types';

export type TreeSize = { boxWidth: number; boxHeight: number; gapX: number; gapY: number };

export type TreeNode = { member: Member; x: number; y: number };

/** One family's lines, each as [x1, y1, x2, y2]. */
export type TreeLink = { parentIds: string[]; childIds: string[]; lines: [number, number, number, number][] };

export type TreeLayout = { nodes: TreeNode[]; links: TreeLink[]; width: number; height: number };

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

export function treeLayout(members: Member[], size: TreeSize): TreeLayout {
  const { boxWidth, boxHeight, gapX, gapY } = size;
  const step = boxWidth + gapX;
  const present = new Set(members.map((m) => m.id));
  const parentsOf = (m: Member) => [...new Set(m.parentIds)].filter((id) => present.has(id) && id !== m.id);
  const x = new Map<string, number>();
  const nodes: TreeNode[] = [];

  familyLayers(members).forEach((layer, row) => {
    // Where each person would like to be: under the middle of the parents already placed.
    const wanted = new Map<string, number>();
    for (const m of layer) {
      const placed = parentsOf(m).filter((id) => x.has(id));
      if (placed.length > 0) wanted.set(m.id, mean(placed.map((id) => x.get(id) as number)));
    }

    // Those with parents in order of where they want to be; each partner without parents right after
    // the person they have children with; anyone left at the end.
    const order = layer.filter((m) => wanted.has(m.id)).sort((a, b) => (wanted.get(a.id) as number) - (wanted.get(b.id) as number));
    const rest = layer.filter((m) => !wanted.has(m.id));
    for (const m of [...rest]) {
      const partnerIndex = order.findIndex((other) =>
        members.some((child) => child.parentIds.includes(m.id) && child.parentIds.includes(other.id)),
      );
      if (row > 0 && partnerIndex >= 0) {
        order.splice(partnerIndex + 1, 0, m);
        rest.splice(rest.indexOf(m), 1);
      }
    }
    // People with no links at all go after the families, so the chart opens on a family.
    const linked = (m: Member) => parentsOf(m).length > 0 || members.some((child) => child.id !== m.id && child.parentIds.includes(m.id));
    order.push(...rest.filter(linked), ...rest.filter((m) => !linked(m)));

    // Left to right, as near as each can get to where they want to be without overlapping.
    const placedX: number[] = [];
    order.forEach((m, i) => {
      const want = wanted.get(m.id) ?? (i === 0 ? 0 : placedX[i - 1] + step);
      placedX.push(i === 0 ? want : Math.max(want, placedX[i - 1] + step));
    });
    // Then the row slides as a whole, so on average people are where they wanted to be: a long row
    // of children spreads out on both sides of their parent instead of only to the right.
    const misses = order.flatMap((m, i) => (wanted.has(m.id) ? [(wanted.get(m.id) as number) - placedX[i]] : []));
    const slide = misses.length > 0 ? mean(misses) : 0;
    order.forEach((m, i) => {
      x.set(m.id, placedX[i] + slide);
      nodes.push({ member: m, x: placedX[i] + slide, y: row * (boxHeight + gapY) });
    });
  });

  if (nodes.length === 0) return { nodes: [], links: [], width: 0, height: 0 };

  // Everything moved right so the leftmost box starts at 0.
  const left = Math.min(...nodes.map((n) => n.x));
  for (const node of nodes) node.x -= left;
  const nodeOf = new Map(nodes.map((n) => [n.member.id, n]));
  const centre = (n: TreeNode) => n.x + boxWidth / 2;

  // One link per set of parents, with all of their children.
  const families = new Map<string, { parentIds: string[]; childIds: string[] }>();
  for (const m of members) {
    const parentIds = parentsOf(m).sort();
    if (parentIds.length === 0) continue;
    const key = parentIds.join('\n');
    const family = families.get(key) ?? { parentIds, childIds: [] };
    family.childIds.push(m.id);
    families.set(key, family);
  }

  const links: TreeLink[] = [...families.values()].map(({ parentIds, childIds }) => {
    const parents = parentIds.map((id) => nodeOf.get(id) as TreeNode);
    const children = childIds.map((id) => nodeOf.get(id) as TreeNode);
    const barY = Math.min(...children.map((n) => n.y)) - gapY / 2;
    const lines: TreeLink['lines'] = [];
    for (const p of parents) lines.push([centre(p), p.y + boxHeight, centre(p), barY]);
    const xs = [...parents, ...children].map(centre);
    if (Math.min(...xs) !== Math.max(...xs)) lines.push([Math.min(...xs), barY, Math.max(...xs), barY]);
    for (const c of children) lines.push([centre(c), barY, centre(c), c.y]);
    return { parentIds, childIds, lines };
  });

  return {
    nodes,
    links,
    width: Math.max(...nodes.map((n) => n.x + boxWidth)),
    height: Math.max(...nodes.map((n) => n.y + boxHeight)),
  };
}
