// What the result screen needs from the phone, read in one go.

import type { Db } from '../db/Db';
import { readStartLanguage } from '../chat/careSession';
import { getCheckin, messagesFor, type Checkin } from '../db/checkins';
import { getMember } from '../db/members';
import { conversationLanguage } from '../domain/language';
import type { Lang, Member, TriageSuggestion } from '../domain/types';

export type FoundResult = {
  status: 'found';
  checkin: Checkin;
  member: Member;
  suggestion: TriageSuggestion;
  /**
   * The language the chat ended in, worked out the way the chat itself does (what the person wrote,
   * from the language the app speaks), so the result is in the same language.
   */
  lang: Lang;
};

export type ResultData =
  /** No such check-in, or its person is no longer on this phone. */
  | { status: 'missing' }
  /** The check-in exists but never ended, so it has no result. `memberId` is whose chat to go back to. */
  | { status: 'unfinished'; memberId: string }
  | FoundResult;

/** Read one check-in with its result and the person it is about. `appLanguage` is what the app is speaking. */
export async function loadResult(db: Db, checkinId: string, appLanguage: Lang = 'English'): Promise<ResultData> {
  const checkin = await getCheckin(db, checkinId);
  if (checkin === null) return { status: 'missing' };

  const { triageSuggestion: suggestion } = checkin;
  if (suggestion === null) return { status: 'unfinished', memberId: checkin.memberId };

  const member = await getMember(db, checkin.memberId);
  if (member === null) return { status: 'missing' };

  const said = (await messagesFor(db, checkinId)).filter((message) => message.role === 'user').map((message) => message.text);
  const lang = conversationLanguage(said, await readStartLanguage(db, appLanguage));
  return { status: 'found', checkin, member, suggestion, lang };
}
