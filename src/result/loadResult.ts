// What the result screen needs from the phone, read in one go.

import type { Db } from '../db/Db';
import { getCheckin, type Checkin } from '../db/checkins';
import { getMember } from '../db/members';
import type { Member, TriageSuggestion } from '../domain/types';

export type FoundResult = {
  status: 'found';
  checkin: Checkin;
  member: Member;
  suggestion: TriageSuggestion;
};

export type ResultData =
  /** No such check-in, or its person is no longer on this phone. */
  | { status: 'missing' }
  /** The check-in exists but never ended, so it has no result. `memberId` is whose chat to go back to. */
  | { status: 'unfinished'; memberId: string }
  | FoundResult;

/** Read one check-in with its result and the person it is about. */
export async function loadResult(db: Db, checkinId: string): Promise<ResultData> {
  const checkin = await getCheckin(db, checkinId);
  if (checkin === null) return { status: 'missing' };

  const { triageSuggestion: suggestion } = checkin;
  if (suggestion === null) return { status: 'unfinished', memberId: checkin.memberId };

  const member = await getMember(db, checkin.memberId);
  if (member === null) return { status: 'missing' };

  return { status: 'found', checkin, member, suggestion };
}
