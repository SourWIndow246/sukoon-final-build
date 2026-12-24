// What a person's page needs from the phone, read in one go.

import type { Db } from '../../db/Db';
import { listCheckins, type Checkin } from '../../db/checkins';
import { listMembers } from '../../db/members';
import { listPrescriptions, type Prescription } from '../../db/prescriptions';
import { getSetting } from '../../db/settings';
import { selfMember } from '../../domain/family';
import type { Member } from '../../domain/types';

/** How many of a person's latest check-ins the page lists. */
export const RECENT_CHECKIN_COUNT = 3;

export type FoundDashboard = {
  status: 'found';
  member: Member;
  /** Everyone, for their links and their family history. */
  members: Member[];
  /** The page is about the person using the app. */
  isYou: boolean;
  /** The latest few check-ins, newest first. */
  checkins: Checkin[];
  /** There are more than those. */
  moreCheckins: boolean;
  /** Their prescriptions from doctor visits, newest visit first. */
  prescriptions: Prescription[];
};

export type DashboardData = { status: 'missing' } | FoundDashboard;

/** Read one person, their family, their latest check-ins and their prescriptions. */
export async function loadDashboard(db: Db, id: string): Promise<DashboardData> {
  const [members, selfId] = await Promise.all([listMembers(db), getSetting(db, 'selfId')]);
  const member = members.find((m) => m.id === id);
  if (member === undefined) return { status: 'missing' };

  const [checkins, prescriptions] = await Promise.all([
    // One more than is shown, to know whether there are others.
    listCheckins(db, { memberId: id, limit: RECENT_CHECKIN_COUNT + 1 }),
    listPrescriptions(db, id),
  ]);
  return {
    status: 'found',
    member,
    members,
    isYou: selfMember(selfId, members)?.id === id,
    checkins: checkins.slice(0, RECENT_CHECKIN_COUNT),
    moreCheckins: checkins.length > RECENT_CHECKIN_COUNT,
    prescriptions,
  };
}
