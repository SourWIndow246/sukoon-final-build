// Where to go when the check-in on the screen has just been deleted.

const ABOUT_ONE_CHECKIN = ['result/[checkinId]', 'chat/[memberId]'];

/**
 * How many screens on top of the stack are a result or a chat, and so show a check-in that may be gone. Null
 * when there is nothing else underneath to go back to.
 */
export function screensAbout(names: string[]): number | null {
  let count = 0;
  while (count < names.length && ABOUT_ONE_CHECKIN.includes(names[names.length - 1 - count])) count += 1;
  return count === names.length ? null : Math.max(count, 1);
}
