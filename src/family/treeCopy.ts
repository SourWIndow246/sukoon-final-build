// The words of the family tree.

export const FAMILY_TREE = 'Family tree';
export const EMPTY_TREE = 'Add family members to see your family tree.';
export const OPEN_TREE = 'See the family tree';

/** The heading over one generation, oldest (0) first, out of `count`. */
export function generationTitle(index: number, count: number): string {
  if (count === 1) return 'Your family';
  if (index === 0) return 'Oldest generation';
  if (index === count - 1) return 'Youngest generation';
  return `Generation ${index + 1}`;
}

/** "Child of Dadaji and Dadi", from the names of the parents who are in the app. */
export function childOf(parents: string[]): string {
  return `Child of ${parents.join(' and ')}`;
}
