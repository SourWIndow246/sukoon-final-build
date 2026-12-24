// Bloodline rules: who passes family conditions down, what links are allowed, and how
// the family tree is laid out. Pure functions over the member list.
// Ported from sukoon-android (src/policy.mjs and src/family.mjs).

import type { Member } from './types';

/** A person has at most two parents by birth. */
export const PARENTS_MAX = 2;

/** The conditions asked about as running in the family. */
export const FAMILY_FLAGS = ['diabetes', 'hypertension', 'heart disease', 'thyroid', 'cancer', 'mental health'];

/** A condition that runs in the family, and the relative it comes from. */
export type AncestorFlag = { condition: string; relative: string };

/** How a blood relative is related to the member, worked out from the tree itself. */
export type Kin = 'parent' | 'grandparent' | 'great-grandparent' | 'sibling';

/**
 * The same, with the relation as the family typed it (for the screen) and the kin from the tree
 * (for the AI). The typed relation is from the account holder's side and may hold a name, so the AI
 * is only ever told the kin.
 */
export type BloodlineNote = AncestorFlag & { relation: string; kin: Kin };

const KIN_BY_DEPTH: Kin[] = ['parent', 'grandparent'];

/**
 * Everyday ways of writing a family-history condition, in English, Hinglish and Hindi. Whole phrases
 * only, never "contains": "low BP", "no diabetes", "BP normal" and "mother had cancer" must not become
 * the person's own condition. Depression and anxiety are left out on purpose: they would put a note
 * on relatives' pages because one person wrote down their own.
 */
const WAYS_TO_SAY: Record<string, readonly string[]> = {
  diabetes: [
    'diabetic', 'type 1 diabetes', 'type 2 diabetes', 'diabetes type 1', 'diabetes type 2', 'diabetes mellitus',
    'sugar', 'high sugar', 'sugar problem', 'sugar ki bimari', 'sugar ki beemari', 'blood sugar', 'high blood sugar',
    'madhumeh', 'शुगर', 'हाई शुगर', 'शुगर की बीमारी', 'डायबिटीज़', 'डायबिटीस', 'मधुमेह',
  ],
  hypertension: [
    'bp', 'high bp', 'bp high', 'bp problem', 'bp ki bimari', 'bp ki beemari', 'blood pressure', 'high blood pressure',
    'बीपी', 'हाई बीपी', 'बीपी की बीमारी', 'ब्लड प्रेशर', 'हाई ब्लड प्रेशर', 'उच्च रक्तचाप',
  ],
  'heart disease': [
    'heart', 'heart problem', 'heart attack', 'heart condition', 'heart failure', 'heart ki bimari', 'heart ki beemari',
    'dil ki bimari', 'dil ki beemari', 'dil ka daura', 'दिल की बीमारी', 'दिल का दौरा', 'हार्ट की बीमारी', 'हार्ट अटैक', 'हृदय रोग',
  ],
  thyroid: [
    'thyroid problem', 'thyroid disease', 'thyroid ki bimari', 'thyroid ki beemari', 'hypothyroid', 'hypothyroidism',
    'hyperthyroid', 'hyperthyroidism', 'थायराइड', 'थायरॉइड', 'थायरॉयड', 'थाइरॉइड', 'थायराइड की बीमारी',
  ],
  cancer: [
    'breast cancer', 'cancer breast', 'lung cancer', 'cancer lung', 'mouth cancer', 'cancer mouth', 'oral cancer',
    'cervical cancer', 'cancer cervix', 'blood cancer', 'stomach cancer', 'colon cancer', 'throat cancer',
    'prostate cancer', 'cancer prostate', 'ovarian cancer', 'कैंसर', 'ब्रेस्ट कैंसर', 'स्तन कैंसर', 'मुँह का कैंसर', 'ब्लड कैंसर',
  ],
  'mental health': ['mental health condition', 'mental health problem', 'mental illness'],
};

/**
 * One spelling for comparing: lower case, "B.P." as "bp", other punctuation as a space, and Hindi
 * without the dot under a letter (nukta), which people leave out as often as not.
 */
function plainWords(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/\u093C/g, '')
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/[\s()[\],;:/_\-\u2013\u2014।]+/g, ' ')
    .trim();
}

const CONDITION_OF = new Map<string, string>(
  FAMILY_FLAGS.flatMap((flag) => [flag, ...(WAYS_TO_SAY[flag] ?? [])].map((way): [string, string] => [plainWords(way), flag])),
);

/** The family-history condition this text names (diabetes, hypertension…), or null for anything else. */
export function familyCondition(raw: string): string | null {
  return CONDITION_OF.get(plainWords(raw)) ?? null;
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
 * parent. A parent then comes down to the layer just above their shallowest child
 * (beside the other parent) when that is lower. Within a layer, members keep the order
 * they were given in. Parent links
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

  for (const member of members) depthOf(member.id);

  // A parent belongs in the row just above their shallowest child, so the line to that child
  // never crosses a row: a parent who married in, or whose own side goes back fewer generations
  // than the other parent's, comes down to sit beside their partner. A parent only ever moves
  // down, never to or below one of their own parents, and never past their children, so this
  // settles; the pass limit is only a guard for data with loops in it.
  for (let pass = 0; pass < members.length; pass++) {
    let moved = false;
    for (const member of members) {
      const childDepths = members
        .filter((m) => m.id !== member.id && m.parentIds.includes(member.id))
        .map((m) => depths.get(m.id) as number);
      if (childDepths.length === 0) continue;
      const wanted = Math.min(...childDepths) - 1;
      const parentDepths = member.parentIds
        .filter((id) => id !== member.id && depths.has(id))
        .map((id) => depths.get(id) as number);
      const lowest = parentDepths.length === 0 ? 0 : 1 + Math.max(...parentDepths);
      if (wanted > (depths.get(member.id) as number) && wanted >= lowest) {
        depths.set(member.id, wanted);
        moved = true;
      }
    }
    if (!moved) break;
  }

  const byDepth = new Map<number, Member[]>();
  for (const member of members) {
    const depth = depths.get(member.id) as number;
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

/** Everyone above this member through their parents, each once, nearest first, with how far up. A loop cannot hang it. */
function ancestorsOf(id: string, members: Member[]): { member: Member; depth: number }[] {
  const found: { member: Member; depth: number }[] = [];
  const seen = new Set<string>([id]);
  let layer = members.find((m) => m.id === id)?.parentIds ?? [];
  for (let depth = 1; layer.length > 0; depth++) {
    const next: string[] = [];
    for (const parentId of layer) {
      if (seen.has(parentId)) continue;
      seen.add(parentId);
      const parent = members.find((m) => m.id === parentId);
      if (!parent) continue;
      found.push({ member: parent, depth });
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
  const ancestorIds = new Set(ancestors.map((a) => a.member.id));
  const parents = new Set(member.parentIds);
  const siblings = members.filter(
    (m) => m.id !== id && !ancestorIds.has(m.id) && m.parentIds.some((parentId) => parents.has(parentId)),
  );

  const notes: BloodlineNote[] = [];
  const add = (relative: Member, kin: Kin, fallback: string) => {
    const conditions = [...relative.familyFlags, ...relative.conditions]
      .map((raw) => familyCondition(raw))
      .filter((c): c is string => c !== null);
    for (const condition of new Set(conditions)) {
      notes.push({ condition, relative: relative.name, relation: relative.relation.trim() || fallback, kin });
    }
  };
  for (const { member: ancestor, depth } of ancestors) add(ancestor, KIN_BY_DEPTH[depth - 1] ?? 'great-grandparent', 'relative');
  for (const sibling of siblings) add(sibling, 'sibling', 'sibling');
  return notes;
}

/** One line per condition for the AI, naming kin and never names: "diabetes (parent, sibling)". */
export function familyHistoryForAi(notes: BloodlineNote[]): string[] {
  const byCondition = new Map<string, string[]>();
  for (const note of notes) {
    const relations = byCondition.get(note.condition) ?? [];
    if (!relations.includes(note.kin)) relations.push(note.kin);
    byCondition.set(note.condition, relations);
  }
  return [...byCondition].map(([condition, relations]) => `${condition} (${relations.join(', ')})`);
}
