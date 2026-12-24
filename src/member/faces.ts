// Which faces to offer first for somebody.

import { ageGroupOf, FACES } from '../ui/faces';

/** Every face by its number, the ones of this age first. The order within each part is the list's own. */
export function facesFor(age: number | undefined): { fitting: number[]; others: number[] } {
  const all = FACES.map((_, index) => index);
  if (age === undefined) return { fitting: all, others: [] };
  const group = ageGroupOf(age);
  return { fitting: all.filter((i) => FACES[i].ageGroup === group), others: all.filter((i) => FACES[i].ageGroup !== group) };
}
