/** @jest-environment node */
import { MAX_SCALE, WHOLE, closes, contained, give, reach, settle, zoomAt } from '../../src/prescriptions/zoom';

const VIEW = { width: 360, height: 600 };
// A tall sheet of paper, drawn 360 by 480.
const FITTED = contained({ width: 1800, height: 2400 }, VIEW);

it('draws the whole photo as big as fits, and the window itself until the photo is known', () => {
  expect(FITTED).toEqual({ width: 360, height: 480 });
  expect(contained({ width: 0, height: 0 }, VIEW)).toEqual(VIEW);
});

it('keeps the point under the fingers where it is while zooming', () => {
  const to = zoomAt({ x: 10, y: -20, scale: 1 }, 2, 50, 80);
  // The part of the photo that was at (50, 80) from the middle still is.
  expect((50 - to.x) / to.scale).toBeCloseTo(50 - 10);
  expect((80 - to.y) / to.scale).toBeCloseTo(80 + 20);
});

it('comes to rest with no gap beside an edge, and in the middle where it is smaller than the window', () => {
  expect(reach(FITTED, VIEW, 2)).toEqual({ x: 180, y: 180 });
  expect(settle({ x: 900, y: -900, scale: 2 }, FITTED, VIEW)).toEqual({ x: 180, y: -180, scale: 2 });
  expect(settle({ x: 90, y: 90, scale: 1 }, FITTED, VIEW)).toEqual(WHOLE);
});

it('is never smaller than whole nor bigger than four times', () => {
  expect(settle({ x: 0, y: 0, scale: 0.3 }, FITTED, VIEW).scale).toBe(1);
  expect(settle({ x: 0, y: 0, scale: 9 }, FITTED, VIEW).scale).toBe(MAX_SCALE);
});

it('follows the fingers inside its limits and gives less and less past them', () => {
  expect(give({ x: 100, y: 0, scale: 2 }, FITTED, VIEW)).toEqual({ x: 100, y: 0, scale: 2 });
  const past = give({ x: 280, y: 0, scale: 2 }, FITTED, VIEW);
  expect(past.x).toBeGreaterThan(180);
  expect(past.x).toBeLessThan(280);
  expect(give({ x: 0, y: 0, scale: 8 }, FITTED, VIEW).scale).toBeLessThan(6);
});

it('is put away by a long pull down or a flick, never by a pull up', () => {
  expect(closes(130, 0)).toBe(true);
  expect(closes(20, 1200)).toBe(true);
  expect(closes(60, 100)).toBe(false);
  expect(closes(-300, 1200)).toBe(false);
});
