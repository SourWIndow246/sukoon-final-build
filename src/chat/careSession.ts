// How a care check-in is opened, carried on and saved. No React in here: useCareChat wires these
// to screen state. Every turn is written to the database before the screen shows it as sent; only an
// emergency is shown first (see useCareChat), because nothing may hold back a red.

import { randomUUID } from 'expo-crypto';

import { answeredCount } from '../../supabase/functions/_shared/careChat';
import {
  addMessage,
  deleteCheckin,
  deleteIfNothingSaid,
  finishCheckin,
  getCheckin,
  lastFinishedFor,
  messagesFor,
  setComplaint,
  startCheckin,
  unfinishedFor,
  type Checkin,
  type CheckinMessage,
  type MessageRole,
} from '../db/checkins';
import type { Db } from '../db/Db';
import { getMember, listMembers } from '../db/members';
import { listPrescriptions } from '../db/prescriptions';
import { getSetting } from '../db/settings';
import { bloodRelativeHistory, familyHistoryForAi } from '../domain/family';
import { closingMessage, emergencyResult } from '../domain/careCopy';
import { detectLanguage } from '../domain/language';
import { QUESTION_COUNT } from '../domain/questions';
import type { Lang, Member } from '../domain/types';
import { hasSelfHarmWords, hasUrgentWords } from '../domain/urgent';
import { isLang } from '../i18n/say';
import { AI_EXPECTED, type CareContext, type CareEngine, type EngineTurn } from '../engine/CareEngine';
import type { Weather } from '../weather/weather';
import type { EngineKind } from './engineChoice';

/**
 * The language a conversation starts in: the one saved for this account, or the one the app is speaking
 * (`appLanguage`, from useLang) when none was saved or the value is not one we know.
 */
export async function readStartLanguage(db: Db, appLanguage: Lang = 'English'): Promise<Lang> {
  const saved = await getSetting(db, 'language');
  return isLang(saved) ? saved : appLanguage;
}

/** One line of the conversation, as the screen needs it. */
export type SavedMessage = { role: MessageRole; text: string };

/** Everything the chat needs once a check-in is open. */
export type OpenSession = {
  /** The engine running this check-in: the one it began with, or the one its own kind calls for. */
  engine: CareEngine;
  kind: EngineKind;
  member: Member;
  checkinId: string;
  messages: SavedMessage[];
  /** What the engine said last: it carries the options, the progress and, at the end, the result. */
  turn: EngineTurn;
  startLanguage: Lang;
  /**
   * The person's last words, when the app closed after saving them and before the reply to them was
   * saved, and the reply could not be worked out now (no signal). The chat shows its reply error
   * and `retry` picks up from here.
   */
  unanswered?: string;
};

/** A check-in left open with something said in it, waiting for "Continue" or "Start fresh". */
export type ResumeOffer = {
  member: Member;
  checkin: Checkin;
  stored: CheckinMessage[];
  startLanguage: Lang;
};

export type Opening =
  | { kind: 'missing' }
  | { kind: 'ask'; offer: ResumeOffer }
  | { kind: 'ready'; session: OpenSession }
  /**
   * It can only be read: a smart check-in that was asked for by id but may not be carried on now, or one
   * about somebody who has died.
   */
  | { kind: 'read'; session: OpenSession };

/**
 * Whether this turn may still be written to the check-in. One that has its result takes nothing more,
 * so a late reply can never replace it; only a red may come after a calmer result. A red is final.
 */
function takes(checkin: Checkin, turn: EngineTurn): boolean {
  return checkin.endedAt === null || (turn.result?.light === 'red' && checkin.light !== 'red');
}

async function saveTurn(db: Db, checkin: Checkin, turn: EngineTurn): Promise<void> {
  // The complaint is the first thing the person said, and it stays that.
  if (turn.complaint !== undefined && checkin.complaint === '') await setComplaint(db, checkin.id, turn.complaint);
  await addMessage(db, checkin.id, { role: 'assistant', text: turn.message, options: turn.options });
  if (turn.result !== undefined) await finishCheckin(db, checkin.id, turn.result);
}

/**
 * Save one engine turn: the complaint it carries, its message, and the result that ends the check-in.
 * Returns false, with nothing saved, when the check-in is gone or already has its result.
 */
export async function persistTurn(db: Db, checkinId: string, turn: EngineTurn): Promise<boolean> {
  let saved = false;
  // All or nothing, so a turn that fails to save leaves no half of it behind to be saved twice.
  await db.tx(async () => {
    const checkin = await getCheckin(db, checkinId);
    if (checkin === null || !takes(checkin, turn)) return;
    await saveTurn(db, checkin, turn);
    saved = true;
  });
  return saved;
}

/** What a check-in was, in case its row has gone by the time a red comes to be saved in it. */
export type Lost = { memberId: string; practice: boolean; messages: SavedMessage[] };

/**
 * Write a check-in that has gone back under its own id, with what was said in it, so a red always has
 * somewhere to be saved. Null when the person it was about is gone too. Call it inside a `tx`.
 */
async function bringBack(db: Db, checkinId: string, lost: Lost): Promise<Checkin | null> {
  if ((await getMember(db, lost.memberId)) === null) return null;
  await startCheckin(db, lost.memberId, lost.practice, { newId: () => checkinId, now: () => new Date().toISOString() });
  for (const { role, text } of lost.messages) await addMessage(db, checkinId, { role, text });
  const first = lost.messages.find((message) => message.role === 'user');
  if (first !== undefined) await setComplaint(db, checkinId, first.text);
  return getCheckin(db, checkinId);
}

/**
 * Save the reply to what the person just said, but only if the check-in is still open and what the
 * person just said is still the last thing stored. A slow smart reply can arrive after the person left
 * and came back, when the answer was already sent again and its reply saved; saving this one too would
 * leave two replies in a row, or put a green over a red. A red is the exception: it is always kept,
 * also when the check-in has gone, if `lost` says what it was.
 * Returns whether the reply was saved.
 */
export async function persistReply(db: Db, checkinId: string, turn: EngineTurn, lost?: Lost): Promise<boolean> {
  let saved = false;
  await db.tx(async () => {
    const red = turn.result?.light === 'red';
    let checkin = await getCheckin(db, checkinId);
    if (checkin === null && red && lost !== undefined) checkin = await bringBack(db, checkinId, lost);
    if (checkin === null || !takes(checkin, turn)) return;
    const stored = await messagesFor(db, checkinId);
    if (!red && stored[stored.length - 1]?.role !== 'user') return;
    await saveTurn(db, checkin, turn);
    saved = true;
  });
  return saved;
}

/**
 * Save what the person said. Their first words are also what the check-in is about, kept from the
 * start so an unanswered check-in still says it in History. Returns false, with nothing saved, when
 * the check-in is gone or already has its result.
 */
export async function saveAnswer(db: Db, checkinId: string, text: string): Promise<boolean> {
  let saved = false;
  await db.tx(async () => {
    const checkin = await getCheckin(db, checkinId);
    if (checkin === null || checkin.endedAt !== null) return;
    await addMessage(db, checkinId, { role: 'user', text });
    if (checkin.complaint === '') await setComplaint(db, checkinId, text);
    saved = true;
  });
  return saved;
}

/**
 * The red turn for an emergency in the person's own words. `engine` works it out on the phone; if it
 * cannot, or has already ended the check-in on something calmer, the same words come from here.
 */
export async function emergencyTurn(
  engine: CareEngine | null,
  text: string,
  { kind, lang, before }: { kind: EngineKind; lang: Lang; before: EngineTurn | null },
): Promise<EngineTurn> {
  try {
    const turn = await engine?.reply(text);
    if (turn?.result?.light === 'red') return turn;
  } catch {
    // the words below are the same emergency result
  }
  const spoken = detectLanguage(text, lang);
  return {
    message: closingMessage('red', spoken),
    options: [],
    answered: before?.answered ?? 0,
    expected: before?.expected ?? expectedFor(kind),
    result: { ...emergencyResult(spoken, hasSelfHarmWords(text)), practice: kind === 'practice' },
  };
}

/**
 * Save an emergency and its red result as one step. A check-in that is already red is left as it is. One
 * that is gone is written again from `lost`; if it cannot be, that is an error, so the screen can say the
 * result is not saved.
 */
export async function saveEmergency(
  db: Db,
  checkinId: string,
  text: string,
  turn: EngineTurn,
  lost?: Lost,
): Promise<void> {
  await db.tx(async () => {
    let checkin = await getCheckin(db, checkinId);
    if (checkin === null && lost !== undefined) checkin = await bringBack(db, checkinId, lost);
    if (checkin === null) throw new Error('The check-in is gone.');
    if (!takes(checkin, turn)) return;
    await addMessage(db, checkinId, { role: 'user', text });
    await saveTurn(db, checkin, { ...turn, complaint: text });
  });
}

/** The kind of engine a check-in was begun with, which is the kind that carries it on. */
export const kindOf = (checkin: Checkin): EngineKind => (checkin.practice ? 'practice' : 'ai');

/** How many questions the progress line expects from an engine of this kind. */
const expectedFor = (kind: EngineKind) => (kind === 'ai' ? AI_EXPECTED : QUESTION_COUNT);

/**
 * What an engine is told about this person: their last finished check-in, the weather, their latest
 * prescription, and the names that must be kept from the AI (the family's and the doctors'). The prescription only changes the opening words, never the practice
 * interview, so one saved between a check-in's start and its resume does not change where a replay
 * ends.
 */
async function contextFor(db: Db, member: Member, lang: Lang, weather: Weather | null): Promise<CareContext> {
  const last = await lastFinishedFor(db, member.id);
  const prescriptions = await listPrescriptions(db, member.id);
  const prescription = prescriptions[0];
  const everyone = await listMembers(db);
  const history = familyHistoryForAi(bloodRelativeHistory(member.id, everyone));
  return {
    member,
    lastCheckin: last ?? undefined,
    now: new Date(),
    lang,
    weather: weather ?? undefined,
    latestPrescription:
      prescription === undefined
        ? undefined
        : { visitDate: prescription.visitDate, doctor: prescription.doctor, medicines: prescription.medicines },
    ...(history.length > 0 ? { familyHistory: history } : {}),
    people: everyone.filter(({ id }) => id !== member.id).map(({ name, relation }) => ({ name, relation })),
    doctors: prescriptions.map(({ doctor }) => doctor).filter((doctor) => doctor.trim() !== ''),
  };
}

/**
 * A brand new check-in, with the engine's opening line saved as its first message. The weather it
 * begins in (none when off or unavailable) is saved on the check-in, so it can be replayed.
 */
export async function beginCheckin(
  db: Db,
  member: Member,
  engine: CareEngine,
  kind: EngineKind,
  startLanguage: Lang,
  weather: Weather | null = null,
): Promise<OpenSession> {
  const turn = await engine.start(await contextFor(db, member, startLanguage, weather));
  const checkinId = await startCheckin(db, member.id, kind === 'practice', undefined, weather);
  await persistTurn(db, checkinId, turn);
  return {
    engine,
    kind,
    member,
    checkinId,
    messages: [{ role: 'assistant', text: turn.message }],
    turn,
    startLanguage,
  };
}

/**
 * Carry on a check-in left open, with `engine`, which must be of the check-in's own kind.
 *
 * An engine that can `resume` is given the stored messages and goes on from them, with no network
 * and no replay. Any other engine has no memory of its own, so it is started again and given the
 * person's stored answers in order; it is deterministic, so it ends up exactly where it was, unless
 * the rules or the person's details changed meanwhile, and then the turn it ends on is saved and shown.
 * Nothing already stored is saved again. The weather is the check-in's own, as stored when it
 * began, never today's: a replay must say what it said the first time.
 *
 * The app can close after an answer is saved and before the reply to it is. That reply is worked
 * out now and saved. If it cannot be (the smart chat with no signal), the chat opens on the answer
 * with `unanswered` set, and the person retries. With `answerLater` an engine that can `resume` is not
 * asked for it at all: the chat opens at once on `unanswered`, and the caller asks.
 */
export async function resumeCheckin(
  db: Db,
  { member, checkin, stored, startLanguage }: ResumeOffer,
  engine: CareEngine,
  { answerLater = false }: { answerLater?: boolean } = {},
): Promise<OpenSession> {
  const ctx = await contextFor(db, member, startLanguage, checkin.weather);
  const messages = stored.map(({ role, text }) => ({ role, text }));
  const last = stored[stored.length - 1];
  const session = (turn: EngineTurn, unanswered?: string): OpenSession => ({
    engine,
    kind: kindOf(checkin),
    member,
    checkinId: checkin.id,
    messages,
    turn,
    startLanguage,
    ...(unanswered === undefined ? {} : { unanswered }),
  });

  if (engine.resume !== undefined) {
    const turn = await engine.resume(ctx, stored);
    if (last === undefined || last.role !== 'user') return session(turn);
    if (answerLater) return session(turn, last.text);
    let reply: EngineTurn;
    try {
      reply = await engine.reply(last.text);
    } catch {
      return session(turn, last.text);
    }
    if (await persistReply(db, checkin.id, reply)) {
      messages.push({ role: 'assistant', text: reply.message });
      return session(reply);
    }
    // A reply to the same answer was saved while this one was being worked out: show what is stored,
    // with its result when that reply ended the check-in.
    const now = await getCheckin(db, checkin.id);
    const current = await messagesFor(db, checkin.id);
    if (now !== null && now.endedAt !== null) return storedSession(member, now, current, startLanguage, engine);
    messages.splice(0, messages.length, ...current.map(({ role, text }) => ({ role, text })));
    return session(await engine.resume(ctx, current));
  }

  let turn = await engine.start(ctx);
  for (const message of stored) {
    if (message.role !== 'user') continue;
    turn = await engine.reply(message.text);
    if (turn.result !== undefined) break; // the check-in is over; later answers have no question
  }
  // Save the turn unless it is what is already on the screen. It is new when the reply to the last
  // answer was never saved, and also when the rules or the person's age changed while the check-in
  // was open: then the replay can end on another question, or on a result that must not be lost.
  if (last === undefined || last.role === 'user' || turn.result !== undefined || turn.message !== last.text) {
    if (await persistTurn(db, checkin.id, turn)) {
      messages.push({ role: 'assistant', text: turn.message });
    } else {
      const now = await getCheckin(db, checkin.id);
      if (now !== null) return storedSession(member, now, await messagesFor(db, checkin.id), startLanguage, engine);
    }
  }
  return session(turn);
}

/**
 * A check-in as it is stored, with nothing worked out again and nothing sent: its messages, and its
 * result when it has one.
 */
function storedSession(
  member: Member,
  checkin: Checkin,
  stored: CheckinMessage[],
  startLanguage: Lang,
  engine: CareEngine,
): OpenSession {
  const kind = kindOf(checkin);
  const last = [...stored].reverse().find((message) => message.role === 'assistant');
  return {
    engine,
    kind,
    member,
    checkinId: checkin.id,
    messages: stored.map(({ role, text }) => ({ role, text })),
    turn: {
      message: last?.text ?? '',
      options: [],
      answered: answeredCount(stored),
      expected: expectedFor(kind),
      ...(checkin.triageSuggestion === null ? {} : { result: checkin.triageSuggestion }),
    },
    startLanguage,
  };
}

/**
 * Look at a check-in again, because it may have moved on since it was read: a reply can land while the
 * person is being asked whether to continue, or on a screen that has gone. One with its result comes
 * back with that result; an open one is carried on. Null when it has been deleted.
 */
export async function reopenCheckin(
  db: Db,
  member: Member,
  checkinId: string,
  makeEngine: (kind: EngineKind) => CareEngine,
  startLanguage: Lang,
): Promise<OpenSession | null> {
  const checkin = await getCheckin(db, checkinId);
  if (checkin === null) return null;
  const stored = await messagesFor(db, checkinId);
  const engine = makeEngine(kindOf(checkin));
  if (checkin.endedAt !== null) return storedSession(member, checkin, stored, startLanguage, engine);
  return resumeCheckin(db, { member, checkin, stored, startLanguage }, engine, { answerLater: true });
}

/**
 * Write a check-in again under a new id with only these messages. Its dates and its weather stay. The
 * old one is left for the caller to remove once the chat has moved to the new one: an emergency saved
 * in the old one meanwhile must not go with it.
 */
async function copyCheckin(db: Db, checkin: Checkin, stored: CheckinMessage[]): Promise<string> {
  let id = '';
  await db.tx(async () => {
    const at = (time: string) => ({ newId: randomUUID, now: () => time });
    id = await startCheckin(db, checkin.memberId, checkin.practice, at(checkin.startedAt), checkin.weather);
    for (const { role, text, options, at: time } of stored) await addMessage(db, id, { role, text, options }, at(time));
    const first = stored.find((message) => message.role === 'user');
    if (first !== undefined) await setComplaint(db, id, checkin.complaint === '' ? first.text : checkin.complaint);
  });
  return id;
}

/**
 * Give an open check-in the weather that was found only after it had opened. `engine`, a new one of the
 * check-in's own kind, is brought to where the chat is with the weather known, and the weather is stored,
 * so a hot day still counts and a replay says the same. What the person has read stays as it is. Their
 * last words may still be waiting for a reply: those are for the caller to give to `engine` next.
 *
 * Returns false, with nothing changed, when the check-in is over, has its weather, has moved on
 * meanwhile, or would have gone another way in this weather. `engine` is not to be used then.
 */
export async function addLateWeather(
  db: Db,
  { member, checkinId, startLanguage }: Pick<OpenSession, 'member' | 'checkinId' | 'startLanguage'>,
  engine: CareEngine,
  weather: Weather,
): Promise<boolean> {
  const checkin = await getCheckin(db, checkinId);
  if (checkin === null || checkin.endedAt !== null || checkin.weather !== null) return false;
  const stored = await messagesFor(db, checkinId);
  const ctx = await contextFor(db, member, startLanguage, weather);
  if (engine.resume !== undefined) {
    await engine.resume(ctx, stored);
  } else {
    const kept = stored.slice(0, stored.map((message) => message.role).lastIndexOf('assistant') + 1);
    const answers = kept.filter((message) => message.role === 'user');
    let turn = await engine.start(ctx);
    for (const { text } of answers) turn = await engine.reply(text);
    if (answers.length > 0 && (turn.result !== undefined || turn.message !== kept[kept.length - 1].text)) return false;
  }

  let added = false;
  await db.tx(async () => {
    const now = await getCheckin(db, checkinId);
    if (now === null || now.endedAt !== null || (await messagesFor(db, checkinId)).length !== stored.length) return;
    await db.run('UPDATE checkins SET weather = ? WHERE id = ?', [JSON.stringify(weather), checkinId]);
    added = true;
  });
  return added;
}

/**
 * Take back the person's last answer in a practice check-in: what was said before it is replayed from
 * the start, so the score is what it would have been, and saved as a copy that replaces this check-in
 * (the caller removes this one). Null, with nothing changed, when there is no answer to take back, the check-in has its result (a red one is
 * final), or the replay does not end on the question that was asked.
 */
export async function takeBackAnswer(
  db: Db,
  { member, checkinId, startLanguage }: Pick<OpenSession, 'member' | 'checkinId' | 'startLanguage'>,
  engine: CareEngine,
): Promise<OpenSession | null> {
  const checkin = await getCheckin(db, checkinId);
  if (checkin === null || checkin.endedAt !== null || !checkin.practice) return null;
  const stored = await messagesFor(db, checkinId);
  const lastAnswer = stored.map((message) => message.role).lastIndexOf('user');
  if (lastAnswer < 1 || stored[stored.length - 1].role !== 'assistant') return null;

  const kept = stored.slice(0, lastAnswer);
  const answers = kept.filter((message) => message.role === 'user');
  let turn = await engine.start(await contextFor(db, member, startLanguage, checkin.weather));
  for (const { text } of answers) turn = await engine.reply(text);
  const asked = kept[kept.length - 1].text;
  if (turn.result !== undefined || (answers.length > 0 && turn.message !== asked)) return null;

  const id = await copyCheckin(db, { ...checkin, complaint: answers.length === 0 ? '' : checkin.complaint }, kept);
  return {
    engine,
    kind: 'practice',
    member,
    checkinId: id,
    messages: kept.map(({ role, text }) => ({ role, text })),
    turn: { ...turn, message: asked },
    startLanguage,
  };
}

/**
 * The practice check-in that takes over from a smart one that could not reply. The person does not
 * have to say it all again: what they first said is given to it, or, if anything they said since was
 * an emergency, that. Later answers are not carried over: they answered other questions.
 */
export async function carryOnInPractice(
  db: Db,
  member: Member,
  fromCheckinId: string | null,
  engine: CareEngine,
  startLanguage: Lang,
  weather: Weather | null,
): Promise<OpenSession> {
  const session = await beginCheckin(db, member, engine, 'practice', startLanguage, weather);
  const said = (fromCheckinId === null ? [] : await messagesFor(db, fromCheckinId))
    .filter((message) => message.role === 'user')
    .map((message) => message.text);
  const words = said.find((text) => hasUrgentWords(text, member)) ?? said[0];
  if (words === undefined) return session;

  let turn: EngineTurn;
  try {
    await saveAnswer(db, session.checkinId, words);
    turn = await engine.reply(words);
    await persistReply(db, session.checkinId, turn);
  } catch (error) {
    // Half a check-in would be offered back in place of the one it was to take over from.
    await deleteCheckin(db, session.checkinId).catch(() => undefined);
    throw error;
  }
  return {
    ...session,
    turn,
    messages: [...session.messages, { role: 'user', text: words }, { role: 'assistant', text: turn.message }],
  };
}

/**
 * Open the chat for a member. A check-in left open with something said in it is offered back to the
 * person and carried on by the engine of its own kind. A smart (AI) one is offered only while the
 * smart chat is what is chosen now (`newKind` is 'ai'): once it is switched off, or nobody is signed
 * in, nothing of it is resumed or sent, and a new practice check-in opens instead, leaving the old
 * one as it was. One with nothing said yet is replaced by a new one, so opening and closing the chat
 * never piles up empty check-ins and the opening is always current. Anything else starts a new
 * check-in too, with `makeEngine(newKind)`. A new check-in gets the weather `weatherNow` finds, which is only asked for then.
 *
 * `checkinId` asks for one check-in in particular (a row in History). It is offered if it is this
 * member's and still open; a smart one that may not be carried on comes back to be read only, and one
 * that has meanwhile ended comes back with its result. Otherwise it is as if none was asked for.
 *
 * Nothing is begun or carried on about someone who has died: what was said can be read, the one asked for
 * or else the one last left open, and with neither there is no chat to open ('missing').
 * `appLanguage` is what the app is speaking, for an account with no language saved.
 */
export async function openCheckin(
  db: Db,
  memberId: string,
  makeEngine: (kind: EngineKind) => CareEngine,
  newKind: EngineKind,
  weatherNow: () => Promise<Weather | null> = async () => null,
  checkinId?: string,
  appLanguage: Lang = 'English',
): Promise<Opening> {
  const member = await getMember(db, memberId);
  if (member === null) return { kind: 'missing' };

  const startLanguage = await readStartLanguage(db, appLanguage);
  const begin = async () =>
    beginCheckin(db, member, makeEngine(newKind), newKind, startLanguage, await weatherNow());

  const asked = checkinId === undefined ? null : await getCheckin(db, checkinId);
  const theirs = asked !== null && asked.memberId === memberId ? asked : null;
  const wanted = theirs ?? (member.passedAway ? await unfinishedFor(db, memberId) : null);
  if (wanted === null && member.passedAway) return { kind: 'missing' };
  if (wanted !== null) {
    const stored = await messagesFor(db, wanted.id);
    const read = () => storedSession(member, wanted, stored, startLanguage, makeEngine('practice'));
    if (member.passedAway) return { kind: 'read', session: read() };
    if (wanted.endedAt !== null) return { kind: 'ready', session: read() };
    if (stored.some((message) => message.role === 'user')) {
      if (kindOf(wanted) === 'ai' && newKind !== 'ai') return { kind: 'read', session: read() };
      return { kind: 'ask', offer: { member, checkin: wanted, stored, startLanguage } };
    }
  }

  const unfinished = await unfinishedFor(db, memberId);
  if (unfinished === null) return { kind: 'ready', session: await begin() };

  const stored = await messagesFor(db, unfinished.id);
  const offer: ResumeOffer = { member, checkin: unfinished, stored, startLanguage };
  if (stored.some((message) => message.role === 'user')) {
    // Withdrawn consent stops all sending, including the answer a smart check-in was left waiting on.
    if (kindOf(unfinished) === 'ai' && newKind !== 'ai') return { kind: 'ready', session: await begin() };
    return { kind: 'ask', offer };
  }

  // Nothing was said, so there is nothing to carry on. Replace it with a fresh one: dated from now,
  // and opening with today's weather, latest prescription and language, which may have changed since
  // the chat was first opened. Opening and closing the chat still never piles up empty check-ins.
  await deleteIfNothingSaid(db, unfinished.id);
  return { kind: 'ready', session: await begin() };
}
