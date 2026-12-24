// The shapes the banyan tree engine takes and gives. x grows to the right and y grows down the
// screen; the eldest generation is at the bottom, so it has the largest y.

export type LinkKind = 'birth' | 'step';

export type TreePerson = {
  id: string;
  parentIds: readonly string[];
  /** Saved partners. People who share a child count as partners too. */
  partnerIds?: readonly string[];
  /** 'step' covers step and adoptive parents. A parent who is not listed is a birth parent. */
  parentKinds?: Readonly<Record<string, LinkKind>>;
  /** 1 for the eldest child. Without it, people keep the order they come in. */
  bornOrder?: number;
};

export type Point = { x: number; y: number };
export type Box = { x: number; y: number; width: number; height: number };

/** Joined cubic curves: a start, then two control points and an end for each curve (1 + 3n points). */
export type CurvePath = Point[];

export type TreeSize = {
  cellWidth: number;
  cellHeight: number;
  /** Between two partners. */
  coupleGap: number;
  /** Between neighbours in a row. */
  gapX: number;
  /** Between rows, before any extra lanes. */
  gapY: number;
  /** How far down a cell the middle of the face is, 0 to 1. Couples join and limbs start there. */
  faceAt?: number;
};

export type TreeNode = {
  id: string;
  /** Top left of the cell. */
  x: number;
  y: number;
  /** 0 for the eldest row. People who are not linked yet have -1. */
  generation: number;
};

/** One partner's short piece of wood, from the middle of their face to the knot. */
export type CoupleArm = { id: string; path: CurvePath; startWidth: number; endWidth: number; box: Box };

export type TreeCouple = {
  key: string;
  ids: [string, string];
  knot: Point;
  arms: [CoupleArm, CoupleArm];
  /** Not filled in yet: the app does not record that a marriage ended. */
  ended?: boolean;
};

export type TreeLimb = {
  /** The same key that trace() gives. */
  key: string;
  parentIds: string[];
  childId: string;
  kind: LinkKind;
  /** Shared by the children of the same parents. */
  family: string;
  /** From the knot (or the face of an only parent) up to the child. */
  path: CurvePath;
  startWidth: number;
  endWidth: number;
  /** Everything the wood covers, to skip limbs that are off the screen. */
  box: Box;
};

export type TreeTrunk = {
  key: string;
  ids: string[];
  x: number;
  topY: number;
  bottomY: number;
  /** At the foot. */
  width: number;
  topWidth: number;
  /** False when other people are in the way: it ends as short hanging roots. */
  grounded: boolean;
};

export type TreeGeneration = {
  /** 0 is the eldest. */
  index: number;
  /** Top of the row. */
  y: number;
  size: number;
};

export type TreeLayout = {
  width: number;
  height: number;
  nodes: TreeNode[];
  couples: TreeCouple[];
  limbs: TreeLimb[];
  trunks: TreeTrunk[];
  /** People with no links. They have nodes too, on the shelf. */
  unlinked: string[];
  /** The side branch they wait on. */
  shelf: { box: Box; branches: CurvePath[] } | null;
  generations: TreeGeneration[];
  /** The linked family alone, without the shelf. */
  bounds: Box;
  cell: { width: number; height: number };
};
