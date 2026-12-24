// What is drawn: which squares of the tree, how finely, and in how much detail. React only hears of it
// when this changes, never while the tree simply moves.
//
// An Svg on Android is a picture of a fixed size: stretched it blurs, and one of the whole tree would
// not fit in memory. So the wood is cut into squares that are always about as big as they are shown,
// and only the squares near the window exist.

import type { Camera, Size } from './camera';
import { MAX_SCALE } from './camera';
import { levelOfDetail, type Box, type Detail } from './banyan';

/** `leaf`: so small that a face would be a few dots, so only the leaves are drawn. */
export type Level = 'leaf' | Detail;

export type Drawn = {
  /** Picture dots for each tree unit, a little more than the scale it is shown at. */
  raster: number;
  /** Squares, both ends included. */
  left: number;
  right: number;
  top: number;
  bottom: number;
  level: Level;
};

/** How wide a square's picture is, in dp. */
const SQUARE = 256;
/** From one fineness to the next. */
const NEXT = 1.5;
/** How far past the window things are kept ready, in dp. */
const READY = 72;
/** More squares than this at once are not worth keeping for a flight. */
export const MANY_SQUARES = 40;

/** Below this the faces go. */
const LEAVES_ONLY = 0.26;

export function levelAt(scale: number): Level {
  'worklet';
  return scale < LEAVES_ONLY ? 'leaf' : levelOfDetail(scale);
}

/** How finely to draw at a scale. Near a limit it stays as it was, so a slow pinch does not redraw it twice. */
export function rasterFor(scale: number, before?: number): number {
  'worklet';
  if (before !== undefined && scale <= before * 1.04 && scale > before / (NEXT * 1.15)) return before;
  const steps = Math.floor(Math.log(MAX_SCALE / scale) / Math.log(NEXT) + 1e-6);
  return MAX_SCALE / Math.pow(NEXT, Math.max(0, steps));
}

/** How wide a square is, in tree units. */
export function squareOf(raster: number): number {
  'worklet';
  return SQUARE / raster;
}

/** `area` is the part of the tree that has anything in it: outside it there is nothing to draw. */
export function drawnAt(camera: Camera, view: Size, area: Box, before?: Drawn): Drawn {
  'worklet';
  const { x, y, scale } = camera;
  const raster = rasterFor(scale, before?.raster);
  const square = squareOf(raster);
  const first = (from: number) => {
    'worklet';
    return Math.floor(from / square);
  };
  const inside = (value: number, min: number, length: number) => {
    'worklet';
    return Math.min(Math.max(value, min), min + length - 0.01);
  };
  return {
    raster,
    left: first(inside((-READY - x) / scale, area.x, area.width)),
    right: first(inside((view.width + READY - x) / scale, area.x, area.width)),
    top: first(inside((-READY - y) / scale, area.y, area.height)),
    bottom: first(inside((view.height + READY - y) / scale, area.y, area.height)),
    level: levelAt(scale),
  };
}

export function sameDrawn(a: Drawn, b: Drawn): boolean {
  'worklet';
  return (
    a.raster === b.raster && a.level === b.level && a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom
  );
}

const count = (d: Drawn) => (d.right - d.left + 1) * (d.bottom - d.top + 1);

/** What to draw for a whole flight, so nothing has to be drawn while it moves: both ends, at the coarser of the two. */
export function drawnFor(from: Camera, to: Camera, view: Size, area: Box): Drawn {
  const small = from.scale < to.scale ? from : to;
  const [a, b] = [from, to].map((camera) => {
    // Seen as if both ends were at the smaller scale, but no wider than each really is.
    const box = { x: -camera.x / camera.scale, y: -camera.y / camera.scale };
    return drawnAt(
      { x: -box.x * small.scale, y: -box.y * small.scale, scale: small.scale },
      { width: (view.width / camera.scale) * small.scale, height: (view.height / camera.scale) * small.scale },
      area,
    );
  });
  const both: Drawn = {
    raster: a.raster,
    level: levelAt(small.scale),
    left: Math.min(a.left, b.left),
    right: Math.max(a.right, b.right),
    top: Math.min(a.top, b.top),
    bottom: Math.max(a.bottom, b.bottom),
  };
  return count(both) <= MANY_SQUARES ? both : drawnAt(to, view, area);
}

/** The part of the tree the squares cover. */
export function boxOfDrawn({ raster, left, right, top, bottom }: Drawn): Box {
  const square = squareOf(raster);
  return { x: left * square, y: top * square, width: (right - left + 1) * square, height: (bottom - top + 1) * square };
}

export type Square = Box & { key: string };

export function squaresOf(drawn: Drawn): Square[] {
  const side = squareOf(drawn.raster);
  const squares: Square[] = [];
  for (let row = drawn.top; row <= drawn.bottom; row++) {
    for (let column = drawn.left; column <= drawn.right; column++) {
      squares.push({ key: `${column},${row}`, x: column * side, y: row * side, width: side, height: side });
    }
  }
  return squares;
}
