// Choosing people for a link: likely ones first, never hiding anyone, and noticing the usual slip.

import type { Member, ParentKind } from '../domain/types';

/** Rarely is a parent less than this much older. It only decides the order. */
const GENERATION = 14;

/** The people to offer, the likely ones apart from everyone else. `age` is of the person being linked, when known. */
export function inLikelyOrder(people: Member[], age: number | undefined, as: 'parent' | 'partner'): { likely: Member[]; others: Member[] } {
  if (age === undefined) return { likely: people, others: [] };
  const fits = (m: Member) => (as === 'parent' ? m.age >= age + GENERATION : m.age >= 18 && Math.abs(m.age - age) < GENERATION);
  return { likely: people.filter(fits), others: people.filter((m) => !fits(m)) };
}

const plain = (text: string) => text.normalize('NFC').trim().toLowerCase();

/** The people whose name or relation has these letters in it. `said` gives the relation as the screen shows it. */
export function matching(people: Member[], typed: string, said: (m: Member) => string): Member[] {
  const words = plain(typed);
  return words === '' ? people : people.filter((m) => plain(`${m.name} ${said(m)}`).includes(words));
}

/** Two parents by birth of whom one is the other's own parent: nearly always a wrong tap. Null when all is well. */
export function parentOfParent(parentIds: string[], kinds: Record<string, ParentKind>, members: Member[]): { elder: Member; younger: Member } | null {
  const picked = members.filter((m) => parentIds.includes(m.id) && kinds[m.id] !== 'step');
  for (const younger of picked) {
    const elder = picked.find((m) => younger.parentIds.includes(m.id));
    if (elder !== undefined) return { elder, younger };
  }
  return null;
}
