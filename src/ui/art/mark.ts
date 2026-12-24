// The Sukoon mark, the same geometry as the app icon (a 256 grid): a roof, and one warm light under
// it, one stroke-width below the roof's inner peak. The view box crops to the mark and its stroke.

const ROOF: readonly (readonly [number, number])[] = [
  [48, 152],
  [128, 82],
  [208, 152],
];
const VIEW = { x: 32, y: 61, width: 192, height: 130 };
const LIGHT = { cx: 128, cy: 163, r: 28 };

export const MARK = {
  viewBox: `${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`,
  roof: ROOF.map(([x, y]) => `${x},${y}`).join(' '),
  stroke: 32,
  /** The whole length of the roof line, so it can be drawn from nothing to all of it. */
  length: ROOF.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - ROOF[i][0], y - ROOF[i][1]), 0),
  light: LIGHT,
  /** How far down the light's centre is, as a part of the mark's width. */
  lightAt: (LIGHT.cy - VIEW.y) / VIEW.width,
};

/** How tall the mark is when it is this wide. */
export function markHeight(width: number): number {
  return (width * VIEW.height) / VIEW.width;
}
