/** @jest-environment node */
// Where each person's box goes in the family-tree flowchart, and the lines between them.

import { treeLayout, type TreeSize } from '../../src/family/treeLayout';
import { member } from '../db/fixtures';

const SIZE: TreeSize = { boxWidth: 100, boxHeight: 60, gapX: 20, gapY: 40 };

const sample = () => [
  member({ id: 'dadaji', name: 'Dadaji' }),
  member({ id: 'dadi', name: 'Dadi' }),
  member({ id: 'papa', name: 'Papa', parentIds: ['dadaji', 'dadi'] }),
  member({ id: 'mummy', name: 'Mummy' }),
  member({ id: 'aarav', name: 'Aarav', parentIds: ['papa', 'mummy'] }),
];

const at = (layout: ReturnType<typeof treeLayout>, id: string) => {
  const node = layout.nodes.find((n) => n.member.id === id);
  if (!node) throw new Error(`no box for ${id}`);
  return node;
};
const centreX = (node: { x: number }) => node.x + SIZE.boxWidth / 2;

describe('treeLayout', () => {
  it('puts each generation in its own row, eldest at the top', () => {
    const layout = treeLayout(sample(), SIZE);
    expect(at(layout, 'dadaji').y).toBe(at(layout, 'dadi').y);
    expect(at(layout, 'papa').y).toBe(at(layout, 'mummy').y);
    expect(at(layout, 'papa').y).toBe(at(layout, 'dadaji').y + SIZE.boxHeight + SIZE.gapY);
    expect(at(layout, 'aarav').y).toBe(at(layout, 'papa').y + SIZE.boxHeight + SIZE.gapY);
  });

  it('keeps boxes in a row apart and the whole chart inside its width and height', () => {
    const layout = treeLayout(sample(), SIZE);
    const papa = at(layout, 'papa');
    const mummy = at(layout, 'mummy');
    expect(Math.abs(papa.x - mummy.x)).toBeGreaterThanOrEqual(SIZE.boxWidth + SIZE.gapX);
    for (const node of layout.nodes) {
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.x + SIZE.boxWidth).toBeLessThanOrEqual(layout.width);
      expect(node.y + SIZE.boxHeight).toBeLessThanOrEqual(layout.height);
    }
  });

  it('puts the other parent beside Papa and Aarav under the two of them', () => {
    const layout = treeLayout(sample(), SIZE);
    const papa = centreX(at(layout, 'papa'));
    const mummy = centreX(at(layout, 'mummy'));
    expect(centreX(at(layout, 'aarav'))).toBeCloseTo((papa + mummy) / 2);
  });

  it('draws a line from each parent down to a bar, and from the bar down to each child', () => {
    const layout = treeLayout(sample(), SIZE);
    const aarav = at(layout, 'aarav');
    const family = layout.links.find((link) => link.childIds.includes('aarav'));
    expect([...(family?.parentIds ?? [])].sort()).toEqual(['mummy', 'papa']);
    const barY = aarav.y - SIZE.gapY / 2;
    // From each parent's bottom middle, from the bar to the child's top middle, and the bar itself.
    for (const parent of ['papa', 'mummy']) {
      const box = at(layout, parent);
      expect(family?.lines).toContainEqual([centreX(box), box.y + SIZE.boxHeight, centreX(box), barY]);
    }
    expect(family?.lines).toContainEqual([centreX(aarav), barY, centreX(aarav), aarav.y]);
    expect(family?.lines.some(([x1, y1, x2, y2]) => y1 === barY && y2 === barY && x1 !== x2)).toBe(true);
  });

  it('puts people with no links after the families in the top row, so the families show first', () => {
    const family = [member({ id: 'single', name: 'Single' }), ...sample(), member({ id: 'alone', name: 'Alone' })];
    const layout = treeLayout(family, SIZE);
    const topRow = layout.nodes.filter((n) => n.y === 0).sort((a, b) => a.x - b.x).map((n) => n.member.id);
    expect(topRow).toEqual(['dadaji', 'dadi', 'single', 'alone']);
    expect(at(layout, 'aarav').x).toBeLessThan(at(layout, 'single').x);
  });

  it('gives brothers and sisters one shared bar from their parents', () => {
    const family = [member({ id: 'ma' }), member({ id: 'a', parentIds: ['ma'] }), member({ id: 'b', parentIds: ['ma'] })];
    const layout = treeLayout(family, SIZE);
    expect(layout.links).toHaveLength(1);
    expect([...layout.links[0].childIds].sort()).toEqual(['a', 'b']);
  });

  it('draws one person, and nobody, without lines or stray numbers', () => {
    const one = treeLayout([member({ id: 'asha' })], SIZE);
    expect(one.nodes).toHaveLength(1);
    expect(one.links).toEqual([]);
    expect(one.width).toBe(SIZE.boxWidth);
    expect(treeLayout([], SIZE)).toEqual({ nodes: [], links: [], width: 0, height: 0 });
  });

  it('copes with a loop and a parent who is not in the app', () => {
    const family = [member({ id: 'a', parentIds: ['b', 'ghost'] }), member({ id: 'b', parentIds: ['a'] })];
    const layout = treeLayout(family, SIZE);
    const numbers = [
      layout.width,
      layout.height,
      ...layout.nodes.flatMap((n) => [n.x, n.y]),
      ...layout.links.flatMap((l) => l.lines.flat()),
    ];
    expect(numbers.every(Number.isFinite)).toBe(true);
    expect(layout.links.flatMap((l) => l.parentIds)).not.toContain('ghost');
  });

  it('grows wider, not squashed, for a big generation', () => {
    const family = [member({ id: 'ma' }), ...Array.from({ length: 8 }, (_, i) => member({ id: `c${i}`, parentIds: ['ma'] }))];
    const layout = treeLayout(family, SIZE);
    expect(layout.width).toBe(8 * SIZE.boxWidth + 7 * SIZE.gapX);
  });
});
