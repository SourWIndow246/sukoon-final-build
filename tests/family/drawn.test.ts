import { drawnAt, drawnFor, boxOfDrawn, levelAt, MANY_SQUARES, rasterFor, sameDrawn, squareOf, squaresOf } from '../../src/family/drawn';

const VIEW = { width: 360, height: 520 };
const AREA = { x: -60, y: -20, width: 6900, height: 1300 };

describe('how finely', () => {
  test('never coarser than shown, and never much finer', () => {
    for (let scale = 0.05; scale <= 2; scale *= 1.03) {
      const raster = rasterFor(scale);
      expect(raster).toBeGreaterThanOrEqual(scale * 0.999);
      expect(raster / scale).toBeLessThan(1.51);
    }
  });

  test('a pinch that hovers at a limit does not redraw it again and again', () => {
    const raster = rasterFor(1);
    expect(rasterFor(raster * 1.02, raster)).toBe(raster);
    expect(rasterFor(raster / 1.55, raster)).toBe(raster);
    expect(rasterFor(raster * 1.1, raster)).toBeGreaterThan(raster);
    expect(rasterFor(raster / 2, raster)).toBeLessThan(raster);
  });

  test('pictures are the same size at any zoom', () => {
    for (const raster of [0.1, 1, 2]) expect(squareOf(raster) * raster).toBeCloseTo(256);
  });
});

describe('what is near', () => {
  const camera = { x: -1000, y: -200, scale: 1 };

  test('covers the window and a little more', () => {
    const box = boxOfDrawn(drawnAt(camera, VIEW, AREA));
    expect(box.x).toBeLessThanOrEqual(1000);
    expect(box.x + box.width).toBeGreaterThanOrEqual(1360);
    expect(box.y + box.height).toBeGreaterThanOrEqual(720);
  });

  test('a small move changes nothing, a big one does', () => {
    const before = drawnAt(camera, VIEW, AREA);
    expect(sameDrawn(before, drawnAt({ ...camera, x: -1003 }, VIEW, AREA, before))).toBe(true);
    expect(sameDrawn(before, drawnAt({ ...camera, x: -1500 }, VIEW, AREA, before))).toBe(false);
  });

  test('no squares are kept for emptiness outside the tree', () => {
    const small = { x: 0, y: 0, width: 300, height: 300 };
    const box = boxOfDrawn(drawnAt({ x: 3000, y: 3000, scale: 1 }, VIEW, small));
    expect(box.width).toBeLessThan(300);
  });

  test('stays a handful of pictures at every zoom', () => {
    for (let scale = 0.05; scale <= 2; scale *= 1.1) {
      expect(squaresOf(drawnAt({ x: -300 * scale, y: 0, scale }, VIEW, AREA)).length).toBeLessThanOrEqual(30);
    }
  });
});

describe('a flight', () => {
  test('has both ends ready before it leaves, at the coarser of the two', () => {
    const from = { x: 0, y: 100, scale: 0.05 };
    const to = { x: -1000, y: -200, scale: 1 };
    const drawn = drawnFor(from, to, VIEW, AREA);
    expect(drawn.raster).toBe(rasterFor(0.05));
    expect(drawn.level).toBe('leaf');
    const box = boxOfDrawn(drawn);
    expect(box.x).toBeLessThanOrEqual(0);
    expect(box.x + box.width).toBeGreaterThanOrEqual(1360);
  });

  test('across a very wide family it only has the place it is going to', () => {
    const to = { x: -6000, y: 0, scale: 1.3 };
    const drawn = drawnFor({ x: 0, y: 0, scale: 1.3 }, to, VIEW, AREA);
    expect(squaresOf(drawn).length).toBeLessThanOrEqual(MANY_SQUARES);
    expect(sameDrawn(drawn, drawnAt(to, VIEW, AREA))).toBe(true);
  });
});

test('faces go before they are only dots', () => {
  expect([0.1, 0.3, 0.5, 1].map(levelAt)).toEqual(['leaf', 'face', 'name', 'full']);
});
