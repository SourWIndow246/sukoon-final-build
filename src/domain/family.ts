// Bloodline rules: who passes family conditions down, what links are allowed, and how
// the family tree is laid out. Pure functions over the member list.
// Ported from sukoon-android (src/policy.mjs and src/family.mjs).

import type { Member } from './types';

/** The conditions asked about as running in the family. */
export const FAMILY_FLAGS = ['diabetes', 'hypertension', 'heart disease', 'thyroid', 'cancer', 'mental health'];

/** A condition that runs in the family, and the relative it comes from. */
export type AncestorFlag = { condition: string; relative: string };

/** The same, with how that relative is related ("Dadaji", or "sibling"), which is what the AI is told. */
export type BloodlineNote = AncestorFlag & { relation: string };

// Everyday ways of saying a family-history condition, read as the condition itself.
const SAME_AS: Record<string, string> = {
  bp: 'hypertension',
  'high bp': 'hypertension',
  'blood pressure': 'hypertension',
  'high blood pressure': 'hypertension',
  sugar: 'diabetes',
  'sugar problem': 'diabetes',
  heart: 'heart disease',
  'heart problem': 'heart disease',
  'thyroid problem': 'thyroid',
};

/** The family-history condition this text names (diabetes, hypertension…), or null for anything else. */
export function familyCondition(raw: string): string | null {
  const text = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if ((FAMILY_FLAGS as readonly string[]).includes(text)) return text;
  return SAME_AS[text] ?? null;
}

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

/** Everyone above this member through their parents, each once, nearest first. A loop cannot hang it. */
function ancestorsOf(id: string, members: Member[]): Member[] {
  const found: Member[] = [];
  const seen = new Set<string>([id]);
  let layer = members.find((m) => m.id === id)?.parentIds ?? [];
  while (layer.length > 0) {
    const next: string[] = [];
    for (const parentId of layer) {
      if (seen.has(parentId)) continue;
      seen.add(parentId);
      const parent = members.find((m) => m.id === parentId);
      if (!parent) continue;
      found.push(parent);
      next.push(...parent.parentIds);
    }
    layer = next;
  }
  return found;
}

/**
 * Family history from every blood relative in the app: parents and everyone above them, and
 * siblings (anyone who shares a parent). It counts their "runs in the family" flags and their own
 * conditions that are family-history conditions. Each relative and condition is listed once; the
 * member's own conditions are not listed.
 */
export function bloodRelativeHistory(id: string, members: Member[]): BloodlineNote[] {
  const member = members.find((m) => m.id === id);
  if (!member) return [];
  const ancestors = ancestorsOf(id, members);
  const ancestorIds = new Set(ancestors.map((a) => a.id));
  const parents = new Set(member.parentIds);
  const siblings = members.filter(
    (m) => m.id !== id && !ancestorIds.has(m.id) && m.parentIds.some((parentId) => parents.has(parentId)),
  );

  const notes: BloodlineNote[] = [];
  const add = (relative: Member, fallback: string) => {
    const conditions = [...relative.familyFlags, ...relative.conditions]
      .map((raw) => familyCondition(raw))
      .filter((c): c is string => c !== null);
    for (const condition of new Set(conditions)) {
      notes.push({ condition, relative: relative.name, relation: relative.relation.trim() || fallback });
    }
  };
  for (const ancestor of ancestors) add(ancestor, 'relative');
  for (const sibling of siblings) add(sibling, 'sibling');
  return notes;
}

// Explicit ranges, no \p{}: safe on every JavaScript engine the app runs on.
const LETTER = 'A-Za-z\\u0900-\\u097F';
const escapeForRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The relation with the relative's name taken out of it, so a name never reaches the AI. */
function relationWithoutName(note: BloodlineNote): string {
  let relation = note.relation;
  for (const word of note.relative.trim().split(/\s+/).filter((w) => w.length >= 2)) {
    relation = relation.replace(new RegExp(`(^|[^${LETTER}])${escapeForRegExp(word)}(?![${LETTER}])`, 'gi'), '$1');
  }
  relation = relation.replace(/[()[\],]+/g, ' ').replace(/\s+/g, ' ').trim();
  return relation || 'relative';
}

/** One line per condition for the AI, naming relations and never names: "diabetes (Dadaji, sibling)". */
export function familyHistoryForAi(notes: BloodlineNote[]): string[] {
  const byCondition = new Map<string, string[]>();
  for (const note of notes) {
    const relations = byCondition.get(note.condition) ?? [];
    const relation = relationWithoutName(note);
    if (!relations.includes(relation)) relations.push(relation);
    byCondition.set(note.condition, relations);
  }
  return [...byCondition].map(([condition, relations]) => `${condition} (${relations.join(', ')})`);
}
