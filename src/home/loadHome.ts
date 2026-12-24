// What Home needs from the phone, read in one go, and who of a big family gets a place on its branch.

import { pageCheckins, type Checkin, type CheckinCursor } from '../db/checkins';
import type { Db } from '../db/Db';
import { listMembers } from '../db/members';
import { livingMembers } from '../domain/family';
import type { Member } from '../domain/types';
import { tokens } from '../theme/tokens';

/** How many check-ins Home shows. */
export const RECENT_COUNT = 3;

export type Recent = { checkin: Checkin; member: Member };

export type HomeData = {
  /** Everyone a check-in can be about. */
  people: Member[];
  /** Nobody was ever added: the first day. Not so for a family whose saved members have all died. */
  nobodyYet: boolean;
  /** The newest check-ins, each with the person it was for. */
  recent: Recent[];
  /** There are more than those. */
  more: boolean;
  /** When this was read, so every row counts its days from the same moment. */
  readAt: Date;
};

/**
 * The newest check-ins, at most `count`. One left unfinished about someone who has since died is passed over:
 * nobody is invited to go on with it. Their results stay.
 */
async function newest(db: Db, members: Member[], count: number): Promise<Recent[]> {
  const byId = new Map(members.map((member) => [member.id, member]));
  const found: Recent[] = [];
  let after: CheckinCursor | null | undefined;
  while (after !== null && found.length < count) {
    const page = await pageCheckins(db, { limit: count, after });
    for (const checkin of page.checkins) {
      const member = byId.get(checkin.memberId);
      if (member && !(member.passedAway && checkin.light === null)) found.push({ checkin, member });
    }
    after = page.next;
  }
  return found.slice(0, count);
}

export async function loadHome(db: Db): Promise<HomeData> {
  const members = await listMembers(db);
  // One more than is shown, to know whether there are others.
  const latest = await newest(db, members, RECENT_COUNT + 1);
  return {
    people: livingMembers(members),
    nobodyYet: members.length === 0,
    recent: latest.slice(0, RECENT_COUNT),
    more: latest.length > RECENT_COUNT,
    readAt: new Date(),
  };
}

export type OnBranch = {
  members: Member[];
  /** What the last leaf is: the way to everyone, the way to add someone, or none when the family fits exactly. */
  last: 'everyone' | 'add' | null;
};

/**
 * Who sits on the branch when it has this many places. Everyone, if they fit. If not, the people of the
 * latest check-ins are among them, and all keep the family's own order, so nobody changes places from one
 * day to the next without a reason.
 */
export function onBranch(people: Member[], recentIds: string[], places: number): OnBranch {
  if (people.length <= places) return { members: people, last: people.length < places ? 'add' : null };
  const lately = new Set(recentIds);
  const chosen = new Set(
    [...people.filter((m) => lately.has(m.id)), ...people.filter((m) => !lately.has(m.id))].slice(0, places - 1).map((m) => m.id),
  );
  return { members: people.filter((m) => chosen.has(m.id)), last: 'everyone' };
}

/** The narrowest place, for short names, and the widest, for a name of one long word. In dp. */
const NARROW = 64;
const WIDE = 96;
const MOST = 8;
/** What a place keeps free beside the name. */
const BESIDE = tokens.space[0];

/**
 * How wide a letter of a name is at most, in dp, in the label's own size (Mukta SemiBold at 17). By kind,
 * because "Mummy" is as wide as "Lakshmi" and much wider than "Savitri".
 */
const LETTERS: [RegExp, number][] = [
  [/\p{Mn}/u, 0], // a sign over or under the letter before it
  [/\p{Mc}/u, 4.5], // a sign beside it
  [/[mwMW]/, 14.6],
  [/[ijlftrszIJ]/, 7.2],
  [/[a-z]/, 9.5],
];
const OTHER_LETTER = 12;

const wordWidth = (word: string) =>
  [...word].reduce((sum, letter) => sum + (LETTERS.find(([kind]) => kind.test(letter))?.[1] ?? OTHER_LETTER), 0);

/**
 * How many people fit side by side across `room` dp, so that a word of a name is broken only when it is very
 * long. The names grow with the phone's font size, so there are fewer places then.
 */
export function placesOnBranch(room: number, people: Member[], fontScale = 1): number {
  const longest = Math.max(0, ...people.flatMap((m) => m.name.split(/\s+/)).map(wordWidth));
  const place = Math.max(NARROW, Math.min(WIDE * fontScale, longest * fontScale + BESIDE));
  return Math.min(MOST, Math.max(2, Math.floor(room / place)));
}
