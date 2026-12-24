// Where the tree is on the screen and how big, as plain arithmetic. Everything here is a worklet, so
// the same rules hold under a finger, in a flight and in a test.
//
// A point of the tree is at `point * scale + (x, y)` in the window the tree is seen through.

import { project, rubberBand } from '../ui/motion';
import type { Box } from './banyan';

export type Camera = { x: number; y: number; scale: number };
export type Size = { width: number; height: number };
/** What lies over the window, so nothing important is put under it. */
export type Insets = { top: number; bottom: number; side: number };

/** As close as it goes. */
export const MAX_SCALE = 2;
/** Names are easy to read from here: 17 sp at a scale of 1. */
export const READABLE = 0.9;
/** A family that nearly fits is shown whole down to here, a little smaller rather than cut off. */
export const NEARLY = 0.8;
/** In a very low window names may be this small, so that a whole person fits. Only large text needs it. */
const LEAST_READABLE = 0.75;
/** What a double tap zooms to. */
export const CLOSE_UP = 1.3;
/** One press of "bigger" or "smaller". */
export const STEP = 1.5;

// How far the family may be moved aside, as parts of the window: its left and top edges come no
// further in than LOW, its right edge no further than HIGH and its foot no further up than FOOT. That
// is enough to bring anybody, wherever they stand, clear of a sheet at the bottom.
const LOW = 0.4;
const HIGH = 0.6;
const FOOT = 0.45;

const clamp = (value: number, min: number, max: number) => {
  'worklet';
  return Math.min(Math.max(value, min), max);
};

/** The scale at which the box just fits between the insets. */
export function fitScale(box: Size, view: Size, inset: Insets): number {
  'worklet';
  const width = Math.max(view.width - inset.side * 2, 1);
  const height = Math.max(view.height - inset.top - inset.bottom, 1);
  return Math.min(width / Math.max(box.width, 1), height / Math.max(box.height, 1));
}

/** The smallest scale: the whole family, or a little under normal size when the family is small. */
export function minScale(box: Size, view: Size, inset: Insets): number {
  'worklet';
  return Math.min(fitScale(box, view, inset), 0.6);
}

export type Range = { min: number; max: number };

/** The places the tree may rest, for one direction. */
function range(length: number, view: number, low: number, high: number): Range {
  'worklet';
  const [min, max] = [view * high - length, view * low];
  const middle = (min + max) / 2;
  return min <= max ? { min, max } : { min: middle, max: middle };
}

export function rangeX(content: Size, view: Size, scale: number): Range {
  'worklet';
  return range(content.width * scale, view.width, LOW, HIGH);
}

export function rangeY(content: Size, view: Size, scale: number): Range {
  'worklet';
  return range(content.height * scale, view.height, LOW, FOOT);
}

/** The nearest place where it may rest. */
export function settle(camera: Camera, content: Size, view: Size): Camera {
  'worklet';
  const [h, v] = [rangeX(content, view, camera.scale), rangeY(content, view, camera.scale)];
  return { x: clamp(camera.x, h.min, h.max), y: clamp(camera.y, v.min, v.max), scale: camera.scale };
}

/** Bigger or smaller about a point of the window, which stays where it is. */
export function zoomAt(camera: Camera, scale: number, fx: number, fy: number): Camera {
  'worklet';
  const k = scale / camera.scale;
  return { x: fx - (fx - camera.x) * k, y: fy - (fy - camera.y) * k, scale };
}

/** Past an edge it follows the finger less and less. */
export function give(value: number, { min, max }: Range, view: number): number {
  'worklet';
  if (value < min) return min + rubberBand(value - min, view);
  if (value > max) return max + rubberBand(value - max, view);
  return value;
}

/** The finger position that would show as `value`: the way back from `give`, to catch it on its way home. */
export function ungive(value: number, { min, max }: Range, view: number): number {
  'worklet';
  const back = (over: number) => {
    'worklet';
    const GIVE = 0.55;
    const seen = Math.min(Math.abs(over), view * 0.95);
    return (Math.sign(over) * seen * view) / (GIVE * (view - seen));
  };
  if (value < min) return min + back(value - min);
  if (value > max) return max + back(value - max);
  return value;
}

/** The same for zooming: past either limit it takes three times as much. */
export function giveScale(scale: number, min: number, max: number): number {
  'worklet';
  if (scale < min) return min * Math.pow(scale / min, 1 / 3);
  if (scale > max) return max * Math.pow(scale / max, 1 / 3);
  return scale;
}

/** Whether letting go at this speed would carry it anywhere worth showing. */
export function isFlick(velocity: number): boolean {
  'worklet';
  return Math.abs(project(velocity)) > 12;
}

/** One direction, with no more empty space than there has to be. `share` of what is spare goes before it. */
function snug(at: number, length: number, from: number, to: number, share: number): number {
  const spare = to - from - length;
  return spare >= 0 ? from + spare * share : clamp(at, to - length, from);
}

/** Puts a point of the tree in the middle of the free part of the window, without showing emptiness beside it. */
export function lookAt(point: { x: number; y: number }, scale: number, box: Box, view: Size, inset: Insets): Camera {
  const top = inset.top;
  const bottom = view.height - inset.bottom;
  const x = snug(view.width / 2 - (point.x - box.x) * scale, box.width * scale, inset.side, view.width - inset.side, 0.5);
  // A small family stands low, near the ground, with the leaves over it.
  const y = snug((top + bottom) / 2 - (point.y - box.y) * scale, box.height * scale, top, bottom, 0.62);
  return { x: x - box.x * scale, y: y - box.y * scale, scale };
}

/** The size at which names are read, or a little less where a whole person would not fit under the switch. */
export function readable(cellHeight: number, view: Size, inset: Insets): number {
  return clamp((view.height - inset.top - inset.bottom) / Math.max(cellHeight, 1), LEAST_READABLE, READABLE);
}

/** The whole family. */
export function wholeTree(box: Box, view: Size, inset: Insets): Camera {
  const scale = Math.min(fitScale(box, view, inset), 1.1);
  return lookAt({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, scale, box, view, inset);
}

/**
 * How the tree opens: the person in the middle, with their near family (`near`) around them if that
 * can be read. When everybody fits at a size that can be read, everybody is there.
 */
export function opening(person: { x: number; y: number }, near: Box, box: Box, view: Size, inset: Insets, least = READABLE): Camera {
  if (fitScale(box, view, inset) >= Math.min(least, NEARLY)) return wholeTree(box, view, inset);
  return lookAt(person, clamp(fitScale(near, view, inset), least, 1), box, view, inset);
}

/**
 * Brings a face to the upper part of the window, clear of the sheet that opens below. `top` is where the
 * upper end of their leaf may be at the highest, and `faceY` how far the face is below that.
 */
export function focusOn(face: { x: number; y: number }, scale: number, content: Size, view: Size, top = 0, faceY = 0): Camera {
  const y = Math.max(view.height * 0.24, top + faceY * scale);
  return settle({ x: view.width / 2 - face.x * scale, y: y - face.y * scale, scale }, content, view);
}

/** What the window shows, in tree units. */
export function seen(camera: Camera, view: Size): Box {
  'worklet';
  return { x: -camera.x / camera.scale, y: -camera.y / camera.scale, width: view.width / camera.scale, height: view.height / camera.scale };
}
