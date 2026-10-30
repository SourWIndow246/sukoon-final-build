// Free-plan member limit. Plus is a local demo toggle and never charges.

/** The free plan holds 5 members in total, in any mix of adults and children. */
export const FREE_MEMBER_LIMIT = 5;

/** Whether one more member may be added, given how many there are now. */
export function canAddMember(count: number, plus: boolean): boolean {
  return plus || count < FREE_MEMBER_LIMIT;
}

/** How many more members can be added, or null when there is no limit (Plus). */
export function placesLeft(count: number, plus: boolean): number | null {
  if (plus) return null;
  return Math.max(0, FREE_MEMBER_LIMIT - count);
}

/** The free plan's History shows the newest 10 check-ins. The rest stay saved, just out of sight. */
export const FREE_HISTORY_LIMIT = 10;

/** How many check-ins History shows, or null when it shows them all (Plus). */
export function historyLimit(plus: boolean): number | null {
  return plus ? null : FREE_HISTORY_LIMIT;
}

/** Whether the saved `plus` setting means Plus is on. Nothing saved is the free plan. */
export function isPlusSetting(value: string | null): boolean {
  return value === '1' || value === 'true';
}
