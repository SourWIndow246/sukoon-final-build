// How a care check-in is opened, carried on and saved. No React in here: useCareChat wires these
// to screen state. Every turn is written to the database before the screen shows it as sent.

import {
  addMessage,
  finishCheckin,
  deleteCheckin,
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
import { latestPrescription } from '../db/prescriptions';
import { getSetting } from '../db/settings';
import { bloodRelativeHistory, familyHistoryForAi } from '../domain/family';
import type { Lang, Member } from '../domain/types';
import type { CareContext, CareEngine, EngineTurn } from '../engine/CareEngine';
import type { Weather } from '../weather/weather';
import type { EngineKind } from './engineChoice';

const LANGUAGES: readonly string[] = ['English', 'Hindi', 'Hinglish'] satisfies Lang[];

/** What a conversation starts in when the person has not chosen a language. */
const DEFAULT_LANGUAGE: Lang = 'Hinglish';

/** The language chosen in Settings, or Hinglish when none was chosen or the value is not one we know. */
export async function readStartLanguage(db: Db): Promise<Lang> {
  const saved = await getSetting(db, 'language');
  return saved !== null && LANGUAGES.includes(saved) ? (saved as Lang) : DEFAULT_LANGUAGE;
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
  | { kind: 'ready'; session: OpenSession };

async function saveTurn(db: Db, checkinId: string, turn: EngineTurn): Promise<void> {
  if (turn.complaint !== undefined) await setComplaint(db, checkinId, turn.complaint);
  await addMessage(db, checkinId, { role: 'assistant', text: turn.message, options: turn.options });
  if (turn.result !== undefined) await finishCheckin(db, checkinId, turn.result);
}

/** Save one engine turn: the complaint it carries, its message, and the result that ends the check-in. */
export async function persistTurn(db: Db, checkinId: string, turn: EngineTurn): Promise<void> {
  // All or nothing, so a turn that fails to save leaves no half of it behind to be saved twice.
  await db.tx(() => saveTurn(db, checkinId, turn));
}

/**
 * Save the reply to what the person just said, but only if what the person just said is still the
 * last thing stored. A slow smart reply can arrive after the person left and came back, when the
 * answer was already sent again and its reply saved; saving this one too would leave two replies in a
 * row and end the check-in twice. Returns whether the reply was saved.
 */
export async function persistReply(db: Db, checkinId: string, turn: EngineTurn): Promise<boolean> {
  let saved = false;
  await db.tx(async () => {
    const stored = await messagesFor(db, checkinId);
    if (stored[stored.length - 1]?.role !== 'user') return;
    await saveTurn(db, checkinId, turn);
    saved = true;
  });
  return saved;
}

/** The kind of engine a check-in was begun with, which is the kind that carries it on. */
export const kindOf = (checkin: Checkin): EngineKind => (checkin.practice ? 'practice' : 'ai');

/**
 * What an engine is told about this person: their last finished check-in, the weather and their
 * latest prescription. The prescription only changes the opening words, never the practice
 * interview, so one saved between a check-in's start and its resume does not change where a replay
 * ends.
 */
async function contextFor(db: Db, member: Member, lang: Lang, weather: Weather | null): Promise<CareContext> {
  const last = await lastFinishedFor(db, member.id);
  const prescription = await latestPrescription(db, member.id);
  const history = familyHistoryForAi(bloodRelativeHistory(member.id, await listMembers(db)));
  return {
    member,
    lastCheckin: last ?? undefined,
    now: new Date(),
    lang,
    weather: weather ?? undefined,
    latestPrescription:
      prescription === null
        ? undefined
        : { visitDate: prescription.visitDate, doctor: prescription.doctor, medicines: prescription.medicines },
    ...(history.length > 0 ? { familyHistory: history } : {}),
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
 * with `unanswered` set, and the person retries.
 */
export async function resumeCheckin(
  db: Db,
  { member, checkin, stored, startLanguage }: ResumeOffer,
  engine: CareEngine,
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
    // A reply to the same answer was saved while this one was being worked out: show what is stored.
    const current = await messagesFor(db, checkin.id);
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
    await persistTurn(db, checkin.id, turn);
    messages.push({ role: 'assistant', text: turn.message });
  }
  return session(turn);
}

/**
 * Open the chat for a member. A check-in left open with something said in it is offered back to the
 * person and carried on by the engine of its own kind. A smart (AI) one is offered only while the
 * smart chat is what is chosen now (`newKind` is 'ai'): once it is switched off, or nobody is signed
 * in, nothing of it is resumed or sent, and a new practice check-in opens instead, leaving the old
 * one as it was. One with nothing said yet is replaced by a new one, so opening and closing the chat
 * never piles up empty check-ins and the opening is always current. Anything else starts a new
 * check-in too, with `makeEngine(newKind)`. A new check-in gets the weather `weatherNow` finds, which is only asked for then.
 */
export async function openCheckin(
  db: Db,
  memberId: string,
  makeEngine: (kind: EngineKind) => CareEngine,
  newKind: EngineKind,
  weatherNow: () => Promise<Weather | null> = async () => null,
): Promise<Opening> {
  const member = await getMember(db, memberId);
  if (member === null) return { kind: 'missing' };

  const startLanguage = await readStartLanguage(db);
  const begin = async () =>
    beginCheckin(db, member, makeEngine(newKind), newKind, startLanguage, await weatherNow());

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
  await deleteCheckin(db, unfinished.id);
  return { kind: 'ready', session: await begin() };
}
