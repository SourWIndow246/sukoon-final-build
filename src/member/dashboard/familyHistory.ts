// What runs in a person's family, as facts: which condition, and which of their blood relatives it is
// noted for. The same relatives the AI is told about (domain/family), and never a word about what may happen.

import { bloodRelativeHistory, birthParentIds, familyCondition, type Kin } from '../../domain/family';
import type { Lang, Member } from '../../domain/types';
import { treeCopy } from '../../family/treeCopy';
import { conditionLabel } from '../../i18n/labels';

export type HistoryLine = {
  /** A family-history word, such as "hypertension". Show it with conditionLabel. */
  condition: string;
  /** The relatives who have it, eldest generation first. */
  has: Member[];
  /** The relatives it is only noted for as running in their family. */
  family: Member[];
};

export type FamilyHistory = {
  lines: HistoryLine[];
  /** Everybody named in the lines, eldest generation first. */
  relatives: Member[];
  /** Noted on the person's own form as running in their family, and not said by any line. */
  alsoNoted: string[];
};

const ELDEST_FIRST: Kin[] = ['great-grandparent', 'grandparent', 'parent', 'sibling'];

const names = (words: readonly string[]) => new Set(words.map(familyCondition).filter((c): c is string => c !== null));

export function familyHistoryOf(id: string, members: Member[]): FamilyHistory {
  const byId = new Map(members.map((m) => [m.id, m]));
  // The rules name a relative by name, and two people can share one, so they are asked with ids for names.
  const notes = bloodRelativeHistory(id, members.map((m) => ({ ...m, name: m.id })));
  const inOrder = [...notes].sort((a, b) => ELDEST_FIRST.indexOf(a.kin) - ELDEST_FIRST.indexOf(b.kin));

  const lines = new Map<string, HistoryLine>();
  // In the order they come up nearest the person, as the notes are.
  for (const { condition } of notes) if (!lines.has(condition)) lines.set(condition, { condition, has: [], family: [] });
  for (const { condition, relative } of inOrder) {
    const member = byId.get(relative) as Member;
    const line = lines.get(condition) as HistoryLine;
    (names(member.conditions).has(condition) ? line.has : line.family).push(member);
  }

  return {
    lines: [...lines.values()],
    relatives: [...new Set(inOrder.map((note) => note.relative))].map((relative) => byId.get(relative) as Member),
    alsoNoted: [...names(byId.get(id)?.familyFlags ?? [])].filter((condition) => !lines.has(condition)),
  };
}

export const hasFamilyHistory = ({ lines, alsoNoted }: FamilyHistory) => lines.length > 0 || alsoNoted.length > 0;

/** "Diabetes is noted for Savitri, Vinod and Rajesh.", the same words the tree uses. */
export function historySentence({ condition, has, family }: HistoryLine, lang: Lang): string {
  const named = (people: Member[]) => people.map((m) => m.name);
  return treeCopy(lang).noted(conditionLabel(condition, lang), named(has), named(family));
}

/** Whether the first is a parent by birth of the second, so a line may be drawn between them. */
export const passesTo = (parent: Member, child: Member) => birthParentIds(child).includes(parent.id);
