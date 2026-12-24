// What to draw at a given zoom and place.

import type { Box, TreeLayout, TreeLimb, TreeNode } from './types';

export type Detail = 'face' | 'name' | 'full';

/** 'face' alone when the tree is small, 'name' with the name plate, 'full' with everything. */
export function levelOfDetail(scale: number): Detail {
  'worklet';
  return scale < 0.45 ? 'face' : scale < 0.7 ? 'name' : 'full';
}

const touches = (a: Box, b: Box, margin: number) =>
  a.x < b.x + b.width + margin && a.x + a.width > b.x - margin && a.y < b.y + b.height + margin && a.y + a.height > b.y - margin;

/** The people whose cell touches the view. `view` and `margin` are in tree units, before zoom. */
export function visibleNodes(layout: TreeLayout, view: Box, margin = 0): TreeNode[] {
  const { width, height } = layout.cell;
  return layout.nodes.filter((n) => touches({ x: n.x, y: n.y, width, height }, view, margin));
}

/** The limbs that may touch the view. */
export function limbsInView(layout: TreeLayout, view: Box, margin = 0): TreeLimb[] {
  return layout.limbs.filter((l) => touches(l.box, view, margin));
}
