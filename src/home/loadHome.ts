// What Home needs from the phone, read in one go, and who of a big family gets a place on its branch.

import { listCheckins, type Checkin } from '../db/checkins';
import type { Db } from '../db/Db';
import { listMembers } from '../db/members';
import { livingMembers } from '../domain/family';
import type { Member } from '../domain/types';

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

export async function loadHome(db: Db): Promise<HomeData> {
  const [members, checkins] = await Promise.all([
    listMembers(db),
    // One more than is shown, to know whether there are others.
    listCheckins(db, { limit: RECENT_COUNT + 1 }),
  ]);
  const byId = new Map(members.map((member) => [member.id, member]));
  return {
    people: livingMembers(members),
    nobodyYet: members.length === 0,
    recent: checkins.slice(0, RECENT_COUNT).flatMap((checkin) => {
      const member = byId.get(checkin.memberId);
      return member ? [{ checkin, member }] : [];
    }),
    more: checkins.length > RECENT_COUNT,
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
const WIDE = 82;
/** About how wide a letter of a name is. */
const LETTER = 9;
const MOST = 8;

/** How many people fit side by side across `room` dp, so that a word of a name is broken only when it is very long. */
export function placesOnBranch(room: number, people: Member[]): number {
  const longest = Math.max(0, ...people.flatMap((m) => m.name.split(/\s+/)).map((word) => [...word].length));
  const place = Math.min(WIDE, Math.max(NARROW, longest * LETTER));
  return Math.min(MOST, Math.max(2, Math.floor(room / place)));
}
