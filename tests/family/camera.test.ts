import {
  focusOn, give, giveScale, isFlick, lookAt, MAX_SCALE, minScale, opening, rangeX, rangeY, readable, READABLE, settle, ungive, wholeTree, zoomAt, type Camera,
} from '../../src/family/camera';

const VIEW = { width: 360, height: 520 };
const INSET = { top: 60, bottom: 64, side: 12 };
const at = (camera: Camera, x: number, y: number) => ({ x: x * camera.scale + camera.x, y: y * camera.scale + camera.y });

describe('zooming', () => {
  test('the point between the fingers stays still', () => {
    const before = { x: -140, y: 33, scale: 0.8 };
    const point = { x: (100 - before.x) / before.scale, y: (300 - before.y) / before.scale };
    const after = zoomAt(before, 1.7, 100, 300);
    expect(at(after, point.x, point.y).x).toBeCloseTo(100);
    expect(at(after, point.x, point.y).y).toBeCloseTo(300);
  });

  test('gives less and less past either limit, and not at all inside them', () => {
    expect(giveScale(1, 0.2, 2)).toBe(1);
    expect(giveScale(4, 0.2, 2)).toBeGreaterThan(2);
    expect(giveScale(4, 0.2, 2)).toBeLessThan(2.6);
    expect(giveScale(0.1, 0.2, 2)).toBeLessThan(0.2);
    expect(giveScale(0.1, 0.2, 2)).toBeGreaterThan(0.15);
  });

  test('the whole family can always be seen, and a small one still gets smaller than normal', () => {
    expect(minScale({ width: 6900, height: 1200 }, VIEW, INSET)).toBeCloseTo(336 / 6900);
    expect(minScale({ width: 100, height: 100 }, VIEW, INSET)).toBe(0.6);
  });
});

describe('edges', () => {
  const range = { min: -500, max: 100 };
  test('a rubber band outside, one to one inside, and it can be caught on its way back', () => {
    expect(give(-20, range, 360)).toBe(-20);
    expect(give(200, range, 360)).toBeGreaterThan(100);
    expect(give(200, range, 360)).toBeLessThan(160);
    for (const finger of [180, 40, -700]) expect(ungive(give(finger, range, 360), range, 360)).toBeCloseTo(finger, 3);
  });

  test('rests with part of the family always in the window', () => {
    const content = { width: 2000, height: 900 };
    const far = settle({ x: 5000, y: -9000, scale: 1 }, content, VIEW);
    expect(far.x).toBeCloseTo(144);
    expect(far.y + 900).toBeCloseTo(520 * 0.45);
    for (const size of [content, { width: 10, height: 10 }]) {
      expect(rangeX(size, VIEW, 1).min).toBeLessThanOrEqual(rangeX(size, VIEW, 1).max);
      expect(rangeY(size, VIEW, 1).min).toBeLessThanOrEqual(rangeY(size, VIEW, 1).max);
    }
  });

  test('only a real flick carries on', () => {
    expect(isFlick(5)).toBe(false);
    expect(isFlick(-900)).toBe(true);
  });
});

describe('opening', () => {
  const box = { x: 0, y: 0, width: 2000, height: 800 };
  const near = { x: 900, y: 0, width: 300, height: 330 };

  test('is centred on the person, big enough to read', () => {
    const camera = opening({ x: 1050, y: 330 }, near, box, VIEW, INSET);
    expect(camera.scale).toBeGreaterThanOrEqual(READABLE);
    expect(at(camera, 1050, 330).x).toBeCloseTo(180);
    expect(at(camera, 1050, 330).y).toBeCloseTo((60 + 456) / 2);
  });

  test('shows no emptiness beside someone at the edge', () => {
    const camera = opening({ x: 40, y: 30 }, { ...near, x: 0 }, box, VIEW, INSET);
    expect(at(camera, 0, 0)).toEqual({ x: 12, y: 60 });
  });

  test('shows everybody when everybody can be read', () => {
    const small = { x: 0, y: 0, width: 300, height: 400 };
    expect(opening({ x: 0, y: 0 }, small, small, VIEW, INSET)).toEqual(wholeTree(small, VIEW, INSET));
    expect(at(wholeTree(small, VIEW, INSET), 150, 0).x).toBeCloseTo(180);
  });

  test('never opens bigger than normal, however few the near family are', () => {
    expect(opening({ x: 1000, y: 10 }, { x: 980, y: 0, width: 40, height: 40 }, box, VIEW, INSET).scale).toBe(1);
  });
});

test('the whole tree keeps a box that does not start at nothing inside the window', () => {
  const box = { x: 100, y: 300, width: 900, height: 500 };
  const camera = wholeTree(box, VIEW, INSET);
  expect(at(camera, 100, 300).x).toBeGreaterThanOrEqual(INSET.side - 0.01);
  expect(at(camera, 1000, 800).x).toBeLessThanOrEqual(VIEW.width - INSET.side + 0.01);
  expect(at(camera, 1000, 800).y).toBeLessThanOrEqual(VIEW.height - INSET.bottom + 0.01);
});

test('anybody can be brought clear of the sheet, whatever corner they stand in', () => {
  const content = { width: 1500, height: 700 };
  for (const face of [{ x: 52, y: 44 }, { x: 1448, y: 44 }, { x: 52, y: 600 }, { x: 1448, y: 600 }]) {
    const camera = focusOn(face, 1, content, VIEW);
    expect(at(camera, face.x, face.y).x).toBeGreaterThan(50);
    expect(at(camera, face.x, face.y).x).toBeLessThan(310);
    expect(at(camera, face.x, face.y).y).toBeLessThan(VIEW.height * 0.36);
    expect(at(camera, face.x, face.y).y).toBeGreaterThan(40);
  }
});

test('somebody at the front of a low window is clear of the switch over it', () => {
  const low = { width: 320, height: 232 };
  const camera = focusOn({ x: 400, y: 500 }, 0.8, { width: 900, height: 900 }, low, 72, 55);
  expect(at(camera, 400, 500 - 55).y).toBeCloseTo(72);
});

test('a whole person fits in a low window, never at a size that cannot be read', () => {
  expect(readable(130, VIEW, INSET)).toBe(READABLE);
  const low = readable(200, { width: 320, height: 292 }, INSET);
  expect(low * 200).toBeCloseTo(292 - 60 - 64);
  expect(readable(200, { width: 320, height: 150 }, INSET)).toBe(0.75);
});

test('looking at a point does not depend on where the box starts', () => {
  const camera = lookAt({ x: 700, y: 500 }, 1, { x: 200, y: 200, width: 1000, height: 1000 }, VIEW, INSET);
  expect(at(camera, 700, 500).x).toBeCloseTo(180);
  expect(MAX_SCALE).toBe(2);
});
