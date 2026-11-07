// What the History tab needs from the phone, read in one go.

import { listCheckins, type Checkin } from '../db/checkins';
import type { Db } from '../db/Db';
import { listMembers } from '../db/members';
import type { Light, Member } from '../domain/types';

/** One row of History: a check-in and the person it was for. */
export type HistoryItem = { checkin: Checkin; member: Member };

export type HistoryFilter = {
  /** Only this person's check-ins. Someone who is no longer on the phone counts as everyone. */
  memberId?: string;
  /** Only check-ins that ended this colour. Unfinished ones have none, so only no colour shows them. */
  light?: Light;
};

export type HistoryData = {
  /** Everyone in the family, for the face chips. */
  members: Member[];
  /** The person the list is for, or null for everyone. */
  selectedId: string | null;
  /** The rows to show, newest first: all of them. */
  items: HistoryItem[];
};

/** Read the family and the check-ins for this filter. */
export async function loadHistory(db: Db, filter: HistoryFilter): Promise<HistoryData> {
  const members = await listMembers(db);
  const selected = members.find((member) => member.id === filter.memberId);
  const checkins = await listCheckins(db, { memberId: selected?.id, light: filter.light });

  const byId = new Map(members.map((member) => [member.id, member]));
  const items = checkins.flatMap((checkin) => {
    const member = byId.get(checkin.memberId);
    return member ? [{ checkin, member }] : [];
  });

  return { members, selectedId: selected?.id ?? null, items };
}
