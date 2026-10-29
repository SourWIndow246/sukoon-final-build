// Bloodline rules: who passes family conditions down, what links are allowed, and how
// the family tree is laid out. Pure functions over the member list.
// Ported from sukoon-android (src/policy.mjs and src/family.mjs).

import type { Member } from './types';

/** A condition that runs in the family, and the relative it comes from. */
export type AncestorFlag = { condition: string; relative: string };

/**
 * Family conditions on a member's ancestor lines, through both parents and as far
 * back as the tree goes. The member's own flags are not included. Each ancestor is
 * visited once, so a shared grandparent is listed once, and a damaged tree that
 * loops back on itself cannot make this run forever.
 *
 * Order: a parent's own flags come before their parents' flags, and the first
 * parent's whole line comes before the second parent's.
 */
export function ancestorFlags(id: string, members: Member[]): AncestorFlag[] {
  const found: AncestorFlag[] = [];
  const visited = new Set<string>([id]); // the member is never their own ancestor

  const visit = (ancestorId: string): void => {
    if (visited.has(ancestorId)) return;
    visited.add(ancestorId);

    const ancestor = members.find((m) => m.id === ancestorId);
    if (!ancestor) return; // a parent link to a member who no longer exists

    for (const condition of ancestor.familyFlags) {
      found.push({ condition, relative: ancestor.name });
    }
    for (const parentId of ancestor.parentIds) visit(parentId);
  };

  const member = members.find((m) => m.id === id);
  for (const parentId of member?.parentIds ?? []) visit(parentId);
  return found;
}

/**
 * Whether making `parentId` a parent of `childId` would create a loop, i.e.
 * `parentId` is `childId` itself or already descends from `childId`.
 */
export function createsCycle(childId: string, parentId: string, members: Member[]): boolean {
  const visited = new Set<string>();

  // Walk up from `id`; true if we reach `childId`.
  const reachesChild = (id: string): boolean => {
    if (id === childId) return true;
    if (visited.has(id)) return false;
    visited.add(id);
    const parents = members.find((m) => m.id === id)?.parentIds ?? [];
    return parents.some(reachesChild);
  };

  return reachesChild(parentId);
}

/**
 * Group members into generations for the family tree: layer 0 has people with no
 * parents in the family, and everyone else sits one layer below their deepest
 * parent. Within a layer, members keep the order they were given in. Parent links
 * to members who no longer exist are ignored, and a loop in the data cannot hang
 * this (the loop is cut where it closes).
 */
export function familyLayers(members: Member[]): Member[][] {
  const depths = new Map<string, number>();

  // `path` holds the ids on the way down to `id`, to cut a loop where it closes.
  const depthOf = (id: string, path: ReadonlySet<string> = new Set()): number => {
    const known = depths.get(id);
    if (known !== undefined) return known;
    if (path.has(id)) return 0;

    const nextPath = new Set(path).add(id);
    const member = members.find((m) => m.id === id);
    const parentIds = (member?.parentIds ?? []).filter((parentId) =>
      members.some((m) => m.id === parentId),
    );
    const depth =
      parentIds.length === 0
        ? 0
        : 1 + Math.max(...parentIds.map((parentId) => depthOf(parentId, nextPath)));

    depths.set(id, depth);
    return depth;
  };

  const byDepth = new Map<number, Member[]>();
  for (const member of members) {
    const depth = depthOf(member.id);
    byDepth.set(depth, [...(byDepth.get(depth) ?? []), member]);
  }

  // Shallowest first. Only depths that have members become layers, so a loop in the
  // data (which can skip a depth) never leaves an empty row.
  return [...byDepth.entries()].sort(([a], [b]) => a - b).map(([, layer]) => layer);
}

/**
 * Remove a member and unlink them as a parent. Their children stay (only the
 * link goes) and so does everyone else. Returns a new list; the input is not changed.
 */
export function unlinkParent(members: Member[], removedId: string): Member[] {
  return members
    .filter((m) => m.id !== removedId)
    .map((m) => ({ ...m, parentIds: m.parentIds.filter((parentId) => parentId !== removedId) }));
}
