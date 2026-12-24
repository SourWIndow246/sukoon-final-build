// How a condition runs through the family: who has it, who is born into the line, and which limbs
// to light, from the roots up. Birth links only. It states what is noted and never what may happen.

import { limbKey, readFamily } from './family';
import type { TreePerson } from './types';

export type TraceStep = {
  /** The limb to light: the same key as in the layout. */
  key: string;
  /** The parents the line comes through. */
  parentIds: string[];
  childId: string;
  /** True when the child has the condition (a full line), false when it only runs in their family (dots). */
  has: boolean;
  /** Steps with the same number light together, starting from 0. */
  order: number;
};

export type Trace = {
  has: string[];
  /** Born to someone who has it, at any distance, and not noted as having it. */
  family: string[];
  /** Only the "runs in the family" note: neither of the two above has to be true. */
  noted: string[];
  steps: TraceStep[];
  /** The keys of the steps, in the same order. */
  limbs: string[];
};

/**
 * `conditionOf` gives the conditions a person has, and `notedOf` the ones only noted as running in
 * their family. Both must already use the same words as `condition`.
 */
export function trace<Person extends TreePerson>(
  people: readonly Person[],
  conditionOf: (person: Person) => readonly string[],
  condition: string,
  notedOf?: (person: Person) => readonly string[],
): Trace {
  const family = readFamily(people);
  const { ids, indexOf, generation, unions } = family;
  const sick = new Set<number>();
  for (const person of people) if (conditionOf(person).includes(condition)) sick.add(indexOf.get(person.id) as number);

  // Eldest rows first, so every parent is settled before their children.
  const inLine = new Set(sick);
  const wave = new Map<number, number>();
  const rising = unions
    .filter((u) => u.kind === 'birth')
    .flatMap((u) => u.children.map((child) => ({ child, parents: u.parents })))
    .sort((a, b) => generation[a.child] - generation[b.child] || a.child - b.child);
  const steps: TraceStep[] = [];
  for (const { child, parents } of rising) {
    const from = parents.filter((p) => inLine.has(p));
    if (from.length === 0) continue;
    inLine.add(child);
    const order = Math.max(...from.map((p) => wave.get(p) ?? 0));
    wave.set(child, Math.max(wave.get(child) ?? 0, order + 1));
    steps.push({ key: limbKey(family, child, parents), parentIds: from.map((p) => ids[p]), childId: ids[child], has: sick.has(child), order });
  }
  steps.sort((a, b) => a.order - b.order);

  const noted = notedOf
    ? people.filter((p) => !sick.has(indexOf.get(p.id) as number) && notedOf(p).includes(condition)).map((p) => p.id)
    : [];
  return {
    has: ids.filter((_, i) => sick.has(i)),
    family: ids.filter((_, i) => inLine.has(i) && !sick.has(i)),
    noted,
    steps,
    limbs: steps.map((s) => s.key),
  };
}
