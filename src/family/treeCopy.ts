// The words of the family tree.

export const FAMILY_TREE = 'Family tree';
export const EMPTY_TREE = 'Add family members to see your family tree.';
export const OPEN_TREE = 'See the family tree';

/** "Child of Dadaji and Dadi", from the names of the parents who are in the app. */
export function childOf(parents: string[]): string {
  return `Child of ${parents.join(' and ')}`;
}
