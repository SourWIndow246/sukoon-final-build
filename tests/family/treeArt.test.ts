import { banyanLayout } from '../../src/family/banyan';
import { areaOf, groundOf, mixed, wholeOf, woodOf } from '../../src/family/treeArt';
import { family } from './banyan/families';

const SIZE = { cellWidth: 104, cellHeight: 132, coupleGap: 12, gapX: 18, gapY: 42 };

test('everything the wood is made of is inside the area it is drawn in', () => {
  for (const n of [1, 2, 12, 60]) {
    const layout = banyanLayout(family(n, 3), SIZE);
    const area = areaOf(layout);
    for (const { box } of [...woodOf(layout, 48), ...groundOf(layout)]) {
      expect(box.y + box.height).toBeLessThanOrEqual(area.y + area.height + 0.01);
      expect(box.x).toBeGreaterThanOrEqual(area.x - 0.01);
      expect(box.x + box.width).toBeLessThanOrEqual(area.x + area.width + 0.01);
    }
  }
});

test('the whole tree has the people not linked yet in it, unless they would make the family tiny', () => {
  const waiting = (n: number) => banyanLayout([...family(12, 1), ...Array.from({ length: n }, (_, i) => ({ id: `w${i}`, parentIds: [] }))], SIZE);
  const few = waiting(2);
  expect(wholeOf(few).width).toBeCloseTo(few.width, 0);
  const many = waiting(300);
  expect(wholeOf(many)).toEqual(many.bounds);
  const none = banyanLayout(family(12, 1), SIZE);
  expect(wholeOf(none)).toEqual(none.bounds);
});

test('the ground is no part of the wood, so it stays as it is when the wood goes dim', () => {
  const layout = banyanLayout(family(12, 1), SIZE);
  expect(woodOf(layout, 48).some((piece) => piece.tone === 'foliage2')).toBe(false);
  expect(groundOf(layout).every((piece) => piece.tone === 'foliage2')).toBe(true);
});

test('a faint colour is one solid colour, so squares that lap over each other show no seam', () => {
  expect(mixed('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  expect(mixed('#A98760', '#0C3828', 1)).toBe('#A98760'.toLowerCase());
  expect(mixed('#A98760', '#0C3828', 0)).toBe('#0C3828'.toLowerCase());
});
