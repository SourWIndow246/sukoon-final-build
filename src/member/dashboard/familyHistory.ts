// The wording of the family-history banner. It is worded as family history to watch, never as a
// prediction (spec section 5.8).

import type { AncestorFlag } from '../../domain/family';

/**
 * One sentence per condition that runs in the family, each naming the relatives it comes from:
 * "Family history: watch for early signs of diabetes (Dadi, Papa)". Conditions are matched without
 * regard to capitals and listed in the order they first appear; a name is listed once.
 */
export function familyHistoryNotes(flags: AncestorFlag[]): string[] {
  const relativesByCondition = new Map<string, string[]>();
  for (const { condition, relative } of flags) {
    const key = condition.trim().toLowerCase();
    const relatives = relativesByCondition.get(key) ?? [];
    if (!relatives.includes(relative)) relatives.push(relative);
    relativesByCondition.set(key, relatives);
  }

  return [...relativesByCondition].map(
    ([condition, relatives]) => `Family history: watch for early signs of ${condition} (${relatives.join(', ')})`,
  );
}
