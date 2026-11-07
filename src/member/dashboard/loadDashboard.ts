// What the member dashboard needs from the phone, read in one go.

import type { Db } from '../../db/Db';
import { listCheckins, type Checkin } from '../../db/checkins';
import { getMember, listMembers } from '../../db/members';
import { listPrescriptions, type Prescription } from '../../db/prescriptions';
import { bloodRelativeHistory, type AncestorFlag } from '../../domain/family';
import type { Member } from '../../domain/types';

/** How many of a person's latest check-ins the dashboard lists. */
export const RECENT_CHECKIN_COUNT = 5;

export type FoundDashboard = {
  status: 'found';
  member: Member;
  /** Conditions that run in the family among this person's blood relatives, and who they come from. */
  familyHistory: AncestorFlag[];
  /** The latest few check-ins, newest first. */
  checkins: Checkin[];
  /** Their prescriptions from doctor visits, newest visit first. */
  prescriptions: Prescription[];
};

export type DashboardData = { status: 'missing' } | FoundDashboard;

/** Read one person, their family history, their latest check-ins and their prescriptions. */
export async function loadDashboard(db: Db, id: string): Promise<DashboardData> {
  const member = await getMember(db, id);
  if (member === null) return { status: 'missing' };

  const [members, checkins, prescriptions] = await Promise.all([
    listMembers(db),
    listCheckins(db, { memberId: id }),
    listPrescriptions(db, id),
  ]);
  return {
    status: 'found',
    member,
    familyHistory: bloodRelativeHistory(id, members),
    checkins: checkins.slice(0, RECENT_CHECKIN_COUNT),
    prescriptions,
  };
}
