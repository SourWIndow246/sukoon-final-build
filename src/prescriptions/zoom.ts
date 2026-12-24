// Where a photo is while it is looked at closely, as plain arithmetic. Everything here is a worklet, so
// the same rules hold under a finger and in a test.
//
// The photo is drawn in the middle of the window, as big as fits. `x` and `y` move its centre from the
// middle of the window, in dp, and `scale` is how much bigger than that it is shown.

import { rubberBand } from '../ui/motion';

export type Size = { width: number; height: number };
export type Place = { x: number; y: number; scale: number };

export const WHOLE: Place = { x: 0, y: 0, scale: 1 };
export const MAX_SCALE = 4;
/** What a double tap goes to. */
export const CLOSE_UP = 2.5;
/** One press of "Bigger" or "Smaller". */
export const STEP = 1.6;

const clamp = (value: number, min: number, max: number) => {
  'worklet';
  return Math.min(Math.max(value, min), max);
};

/** The size a photo is drawn at so that all of it is seen. */
export function contained(photo: Size, view: Size): Size {
  'worklet';
  if (photo.width <= 0 || photo.height <= 0) return view;
  const scale = Math.min(view.width / photo.width, view.height / photo.height);
  return { width: photo.width * scale, height: photo.height * scale };
}

/** How far the photo may move each way before its edge would leave the edge of the window. */
export function reach(fitted: Size, view: Size, scale: number): { x: number; y: number } {
  'worklet';
  return {
    x: Math.max(0, (fitted.width * scale - view.width) / 2),
    y: Math.max(0, (fitted.height * scale - view.height) / 2),
  };
}

/** Bigger or smaller about a point, given from the middle of the window, which stays where it is. */
export function zoomAt(place: Place, scale: number, fx: number, fy: number): Place {
  'worklet';
  const k = scale / place.scale;
  return { x: fx - (fx - place.x) * k, y: fy - (fy - place.y) * k, scale };
}

/** The nearest place it may rest: never smaller than whole, never closer than is sharp, never past an edge. */
export function settle(place: Place, fitted: Size, view: Size): Place {
  'worklet';
  const scale = clamp(place.scale, 1, MAX_SCALE);
  const at = scale === place.scale ? place : zoomAt(place, scale, 0, 0);
  const far = reach(fitted, view, scale);
  return { x: clamp(at.x, -far.x, far.x), y: clamp(at.y, -far.y, far.y), scale };
}

/** What is shown while fingers pull: past an edge or a limit it follows them less and less. */
export function give(place: Place, fitted: Size, view: Size): Place {
  'worklet';
  const { scale } = place;
  const shown = scale < 1 ? Math.pow(scale, 1 / 3) : scale > MAX_SCALE ? MAX_SCALE * Math.pow(scale / MAX_SCALE, 1 / 3) : scale;
  const far = reach(fitted, view, shown);
  const soft = (value: number, max: number, size: number) => {
    'worklet';
    if (value > max) return max + rubberBand(value - max, size);
    return value < -max ? -max + rubberBand(value + max, size) : value;
  };
  return { x: soft(place.x, far.x, view.width), y: soft(place.y, far.y, view.height), scale: shown };
}

/** Let go at this distance and speed, is the whole photo being thrown away downwards? A flick is enough. */
export function closes(pulled: number, velocity: number): boolean {
  'worklet';
  return pulled > 0 && (pulled > 120 || velocity > 800);
}
