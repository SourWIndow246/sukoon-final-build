// What the History tab needs from the phone. The family and the first page are read in one go; older
// check-ins follow a page at a time as the person gets to the end of the list.

import { pageCheckins, type Checkin, type CheckinCursor } from '../db/checkins';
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

export type HistoryPage = {
  /** Newest first. */
  items: HistoryItem[];
  /** Where the next page starts, or null when these are the oldest. */
  next: CheckinCursor | null;
};

export type HistoryData = HistoryPage & {
  /** Everyone in the family, for the face chips. */
  members: Member[];
  /** The person this list is for, or null for everyone. */
  selectedId: string | null;
  /** The colour this list is for, or null for all. */
  light: Light | null;
  /** When it was read, so every row counts "2 days ago" from the same moment. */
  readAt: Date;
};

/** How many check-ins are read at a time. */
export const HISTORY_PAGE = 30;

/** One page of this list, for a family already read. */
export async function pageHistory(
  db: Db,
  { members, selectedId, light }: Pick<HistoryData, 'members' | 'selectedId' | 'light'>,
  limit: number,
  after?: CheckinCursor,
): Promise<HistoryPage> {
  const { checkins, next } = await pageCheckins(db, {
    limit,
    after,
    memberId: selectedId ?? undefined,
    light: light ?? undefined,
  });
  const byId = new Map(members.map((member) => [member.id, member]));
  const items = checkins.flatMap((checkin) => {
    const member = byId.get(checkin.memberId);
    return member ? [{ checkin, member }] : [];
  });
  return { items, next };
}

/** Read the family and the newest `limit` check-ins for this filter. */
export async function loadHistory(db: Db, filter: HistoryFilter, limit: number = HISTORY_PAGE): Promise<HistoryData> {
  const members = await listMembers(db);
  const selected = members.find((member) => member.id === filter.memberId);
  const list = { members, selectedId: selected?.id ?? null, light: filter.light ?? null };
  return { ...list, ...(await pageHistory(db, list, limit)), readAt: new Date() };
}
