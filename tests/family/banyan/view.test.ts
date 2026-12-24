import { banyanLayout, curveD, levelOfDetail, limbD, limbsInView, pointsAlong, sapPath, trace, trunkD, visibleNodes } from '../../../src/family/banyan';
import { SIZE } from './checks';
import { ELEVEN, family } from './families';

describe('levelOfDetail', () => {
  test('faces only when far away, then names, then everything', () => {
    expect([0.15, 0.44, 0.45, 0.69, 0.7, 1.6].map(levelOfDetail)).toEqual(['face', 'face', 'name', 'name', 'full', 'full']);
  });
});

describe('what is near the screen', () => {
  const layout = banyanLayout(family(120, 2), SIZE);

  test('gives the people whose cell touches the view, plus a margin', () => {
    const view = { x: 1000, y: 200, width: 360, height: 700 };
    const near = visibleNodes(layout, view);
    const brute = layout.nodes.filter((n) => n.x < 1360 && n.x + SIZE.cellWidth > 1000 && n.y < 900 && n.y + SIZE.cellHeight > 200);
    expect(near).toEqual(brute);
    expect(near.length).toBeGreaterThan(0);
    expect(near.length).toBeLessThan(layout.nodes.length / 2);
    expect(visibleNodes(layout, view, 400).length).toBeGreaterThan(near.length);
    expect(visibleNodes(layout, { x: -5000, y: 0, width: 10, height: 10 })).toEqual([]);
  });

  test('gives the limbs that touch the view', () => {
    const view = { x: 1000, y: 200, width: 360, height: 700 };
    const near = limbsInView(layout, view);
    expect(near.length).toBeGreaterThan(0);
    expect(near.length).toBeLessThan(layout.limbs.length);
    for (const l of layout.limbs) if (pointsAlong(l.path, 12).some((p) => p.x > 1000 && p.x < 1360 && p.y > 200 && p.y < 900)) expect(near).toContain(l);
  });
});

describe('shapes', () => {
  const layout = banyanLayout(ELEVEN, SIZE);

  test('a limb is one closed outline, wide at the root and narrow at the child', () => {
    for (const limb of layout.limbs) {
      expect(limb.startWidth).toBeGreaterThan(limb.endWidth);
      expect(limbD(limb)).toMatch(/^M[-\d. LAZ]+Z$/);
      expect(limbD(limb)).not.toMatch(/NaN|Infinity/);
    }
    expect(trunkD(layout.trunks[0])).toMatch(/^M.*Z$/);
  });

  test('a path as a line is one move and its curves', () => {
    expect(curveD([{ x: 0, y: 0 }, { x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5.55, y: 6 }])).toBe('M0 0C1 2 3 4 5.6 6');
  });

  test('the traced line runs from the parent who has it, through the knot, to the child', () => {
    const { steps } = trace(ELEVEN, (p) => (p.id === 'Savitri' ? ['x'] : []), 'x');
    const node = new Map(layout.nodes.map((n) => [n.id, n]));
    const sap = sapPath(layout, steps[0])!;
    const [line] = sap.lines;
    const savitri = node.get('Savitri')!;
    expect(line[0].x).toBeCloseTo(savitri.x + SIZE.cellWidth / 2);
    const knot = layout.couples.find((c) => c.ids.includes('Savitri'))!.knot;
    expect(line).toContainEqual(knot);
    const limb = layout.limbs.find((l) => l.key === steps[0].key)!;
    expect(line[line.length - 1]).toEqual(limb.path[limb.path.length - 1]);
    expect((line.length - 1) % 3).toBe(0);
    // Apart, for a full line up to the knot and dots after it.
    expect(sap.arms).toEqual([{ id: 'Savitri', path: line.slice(0, line.indexOf(knot) + 1) }]);
    expect(sap.limb).toBe(limb.path);
  });

  test('an only parent has no arm, and an unknown key gives nothing', () => {
    const meena = trace(ELEVEN, (p) => (p.id === 'Shanta' ? ['x'] : []), 'x').steps[0];
    const sap = sapPath(layout, meena)!;
    expect(sap.arms).toEqual([]);
    expect(sap.lines).toEqual([sap.limb]);
    expect(sapPath(layout, { key: 'nobody', parentIds: [] })).toBeNull();
  });

  test('both parents have it: one line from each, meeting at the knot', () => {
    const { steps } = trace(ELEVEN, (p) => (['Savitri', 'Raghu'].includes(p.id) ? ['x'] : []), 'x');
    expect(sapPath(layout, steps[0])!.lines).toHaveLength(2);
  });
});
