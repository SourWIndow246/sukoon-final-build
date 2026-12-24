// Bloodline rules: who passes family conditions down, what links are allowed, and how
// the family tree is laid out. Pure functions over the member list.
// Ported from sukoon-android (src/policy.mjs and src/family.mjs).

import type { Member } from './types';

/** A person has at most two parents by birth. */
export const PARENTS_MAX = 2;
/** Step and adoptive parents, besides the two by birth. */
export const STEP_PARENTS_MAX = 2;

/** The conditions asked about as running in the family. */
export const FAMILY_FLAGS = ['diabetes', 'hypertension', 'heart disease', 'thyroid', 'cancer', 'mental health'];

/** This person's parents by birth: the only ones who pass family history down. */
export function birthParentIds(member: Pick<Member, 'parentIds' | 'parentKinds'>): string[] {
  return member.parentIds.filter((id) => member.parentKinds[id] !== 'step');
}

/** Everyone who can fall ill: the people to offer for a check-in, a prescription or on Home. Someone who has died stays in the tree and in family history only. */
export function livingMembers(members: Member[]): Member[] {
  return members.filter((m) => !m.passedAway);
}

/**
 * "You" in the family: the member chosen (the setting `selfId`), or, when nobody was chosen or that
 * person is gone, the only one whose relation says Self. Null when that leaves it unclear.
 */
export function selfMember(selfId: string | null, members: Member[]): Member | null {
  const chosen = members.find((m) => m.id === selfId);
  if (chosen) return chosen;
  const selves = members.filter((m) => m.relation.trim().toLowerCase() === 'self');
  return selves.length === 1 ? selves[0] : null;
}

/** The parent links a new brother or sister of this person starts with. Empty when they have no parents in the app: ask for a parent first, then link both. */
export function siblingLinks(member: Member): Pick<Member, 'parentIds' | 'parentKinds'> {
  return { parentIds: [...member.parentIds], parentKinds: { ...member.parentKinds } };
}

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
 * Family conditions on a member's ancestor lines, through both birth parents and as far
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
    for (const parentId of birthParentIds(ancestor)) visit(parentId);
  };

  const member = members.find((m) => m.id === id);
  for (const parentId of member ? birthParentIds(member) : []) visit(parentId);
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
 * parent. Partners share a layer, so a couple moves as one. A parent then comes down to the layer
 * just above their shallowest child (beside the other parent) when that is lower. Within a layer,
 * members keep the order they were given in. Links to members who no longer exist are ignored, and
 * a loop in the data cannot hang this (the loop is cut where it closes).
 */
export function familyLayers(members: Member[]): Member[][] {
  // Partners, and their partners, are one group: `groupOf` names it by its first member.
  const byId = new Map(members.map((m) => [m.id, m]));
  const groupOf = new Map<string, string>();
  for (const { id } of members) {
    if (groupOf.has(id)) continue;
    const waiting = [id];
    for (let next = waiting.pop(); next !== undefined; next = waiting.pop()) {
      if (groupOf.has(next)) continue;
      groupOf.set(next, id);
      waiting.push(...(byId.get(next)?.partnerIds ?? []).filter((partner) => byId.has(partner)));
    }
  }
  const parentGroups = new Map<string, Set<string>>();
  const childGroups = new Map<string, Set<string>>();
  for (const group of groupOf.values()) {
    parentGroups.set(group, new Set());
    childGroups.set(group, new Set());
  }
  for (const member of members) {
    const group = groupOf.get(member.id) as string;
    for (const parentId of member.parentIds) {
      const above = groupOf.get(parentId);
      if (above === undefined || above === group) continue;
      parentGroups.get(group)?.add(above);
      childGroups.get(above)?.add(group);
    }
  }
  const depths = new Map<string, number>();
  const lowest = (groups: Set<string> | undefined) => Math.max(-1, ...[...(groups ?? [])].map((g) => depths.get(g) ?? 0));

  // `path` holds the groups on the way down to this one, to cut a loop where it closes.
  const depthOf = (group: string, path: ReadonlySet<string> = new Set()): number => {
    const known = depths.get(group);
    if (known !== undefined) return known;
    if (path.has(group)) return 0;
    const nextPath = new Set(path).add(group);
    const above = [...(parentGroups.get(group) ?? [])].map((parent) => depthOf(parent, nextPath));
    const depth = above.length === 0 ? 0 : 1 + Math.max(...above);
    depths.set(group, depth);
    return depth;
  };
  for (const group of parentGroups.keys()) depthOf(group);

  // A parent belongs in the row just above their shallowest child, so the line to that child
  // never crosses a row: a parent who married in, or whose own side goes back fewer generations
  // than the other parent's, comes down to sit beside their partner. A parent only ever moves
  // down, never to or below one of their own parents, and never past their children, so this
  // settles; the pass limit is only a guard for data with loops in it.
  for (let pass = 0; pass < members.length; pass++) {
    let moved = false;
    for (const [group, children] of childGroups) {
      if (children.size === 0) continue;
      const wanted = Math.min(...[...children].map((child) => depths.get(child) as number)) - 1;
      if (wanted > (depths.get(group) as number) && wanted >= 1 + lowest(parentGroups.get(group))) {
        depths.set(group, wanted);
        moved = true;
      }
    }
    if (!moved) break;
  }

  const byDepth = new Map<number, Member[]>();
  for (const member of members) {
    const depth = depths.get(groupOf.get(member.id) as string) as number;
    byDepth.set(depth, [...(byDepth.get(depth) ?? []), member]);
  }

  // Shallowest first. Only depths that have members become layers, so a loop in the
  // data (which can skip a depth) never leaves an empty row.
  return [...byDepth.entries()].sort(([a], [b]) => a - b).map(([, layer]) => layer);
}

/**
 * Remove a member and unlink them as a parent and as a partner. Their children stay (only the
 * link goes) and so does everyone else. Returns a new list; the input is not changed.
 */
export function unlinkParent(members: Member[], removedId: string): Member[] {
  return members
    .filter((m) => m.id !== removedId)
    .map((m) => ({
      ...m,
      parentIds: m.parentIds.filter((parentId) => parentId !== removedId),
      parentKinds: Object.fromEntries(Object.entries(m.parentKinds).filter(([parentId]) => parentId !== removedId)),
      partnerIds: m.partnerIds.filter((partnerId) => partnerId !== removedId),
    }));
}

/** Everyone above this member through their birth parents, each once, nearest first, with how far up. A loop cannot hang it. */
function ancestorsOf(id: string, members: Member[]): { member: Member; depth: number }[] {
  const found: { member: Member; depth: number }[] = [];
  const seen = new Set<string>([id]);
  const self = members.find((m) => m.id === id);
  let layer = self ? birthParentIds(self) : [];
  for (let depth = 1; layer.length > 0; depth++) {
    const next: string[] = [];
    for (const parentId of layer) {
      if (seen.has(parentId)) continue;
      seen.add(parentId);
      const parent = members.find((m) => m.id === parentId);
      if (!parent) continue;
      found.push({ member: parent, depth });
      next.push(...birthParentIds(parent));
    }
    layer = next;
  }
  return found;
}

/**
 * Family history from every blood relative in the app: parents and everyone above them, and
 * siblings (anyone who shares a birth parent). Step parents, step siblings and partners are not blood. It counts their "runs in the family" flags and their own
 * conditions that are family-history conditions. Each relative and condition is listed once; the
 * member's own conditions are not listed.
 */
export function bloodRelativeHistory(id: string, members: Member[]): BloodlineNote[] {
  const member = members.find((m) => m.id === id);
  if (!member) return [];
  const ancestors = ancestorsOf(id, members);
  const ancestorIds = new Set(ancestors.map((a) => a.member.id));
  const parents = new Set(birthParentIds(member));
  const siblings = members.filter(
    (m) => m.id !== id && !ancestorIds.has(m.id) && birthParentIds(m).some((parentId) => parents.has(parentId)),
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
