// The lantern drops and lights once, when a result has just come. Looking at it again, today or in a year, is
// not the moment it came, so it simply hangs there lit.

/** How long after the chat ended the result still counts as just come: time to read the end of the chat first. */
export const JUST_NOW_MS = 2 * 60_000;

// Results already shown since the app was opened. An older one is past JUST_NOW_MS anyway.
const shown = new Set<string>();

/** Whether this is the first look at a result that has just come. Asking counts as looking. */
export function firstLook(checkin: { id: string; endedAt: string | null }, fromHistory: boolean, now: Date): boolean {
  const before = shown.has(checkin.id);
  shown.add(checkin.id);
  if (before || fromHistory || checkin.endedAt === null) return false;
  const since = now.getTime() - new Date(checkin.endedAt).getTime();
  return since >= 0 && since < JUST_NOW_MS;
}
