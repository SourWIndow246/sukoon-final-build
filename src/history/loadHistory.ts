// What the History tab needs from the phone, read in one go.

import { listCheckins, type Checkin } from '../db/checkins';
import type { Db } from '../db/Db';
import { listMembers } from '../db/members';
import { getSetting } from '../db/settings';
import { historyLimit, isPlusSetting } from '../domain/plan';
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
  /** The rows to show, newest first. On the free plan, no more than the newest ten. */
  items: HistoryItem[];
  /** Older check-ins are being held back because of the free plan. */
  locked: boolean;
};

/** Read the family, the check-ins for this filter, and the plan, and apply the free plan's limit. */
export async function loadHistory(db: Db, filter: HistoryFilter): Promise<HistoryData> {
  const members = await listMembers(db);
  const selected = members.find((member) => member.id === filter.memberId);
  const checkins = await listCheckins(db, { memberId: selected?.id, light: filter.light });
  const plus = isPlusSetting(await getSetting(db, 'plus'));

  const byId = new Map(members.map((member) => [member.id, member]));
  const everything = checkins.flatMap((checkin) => {
    const member = byId.get(checkin.memberId);
    return member ? [{ checkin, member }] : [];
  });

  const limit = historyLimit(plus);
  const locked = limit !== null && everything.length > limit;
  return {
    members,
    selectedId: selected?.id ?? null,
    items: limit === null ? everything : everything.slice(0, limit),
    locked,
  };
}
