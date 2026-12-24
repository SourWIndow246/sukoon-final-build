// The one interface the care chat talks to. Phase 1 plugs in `PracticeEngine`; phase 2 plugs in
// a server-backed engine behind the same interface, with the same screens and storage.

import type { Lang, Light, Member, TriageSuggestion } from '../domain/types';
import type { Weather } from '../weather/weather';

/** How many questions the progress line expects of a smart chat. The AI decides when to stop; this is only a guide. */
export const AI_EXPECTED = 8;

/** The person's most recent finished check-in, used to make the opening line time-aware. */
export type LastCheckin = {
  /** ISO 8601 timestamp of when that check-in ended. */
  endedAt: string;
  light: Light;
  /** What the person said was wrong, in their own words. */
  complaint: string;
};

/** Everything an engine needs to begin one check-in. */
export type CareContext = {
  /** Who is unwell. */
  member: Member;
  lastCheckin?: LastCheckin;
  /** The current time. Engines read the time from here, never from a clock. */
  now: Date;
  /** The language to start in; each later reply can change it. */
  lang: Lang;
  /**
   * The weather when the check-in began, if the person has weather switched on and it could be
   * had. A resumed check-in is given the weather it began with, so a replay says the same things.
   */
  weather?: Weather;
  /**
   * The most recent prescription saved for this person, if any: its date and doctor, which the
   * opening line mentions. It does not change what the practice interview asks or concludes. The
   * medicines on it are optional and only the AI engine reads them.
   */
  latestPrescription?: { visitDate: string; doctor: string; medicines?: string[] };
  /**
   * Conditions that run among this person's blood relatives, one line each with the relations it
   * comes from and never a name ("diabetes (Dadaji, sibling)"). Only the AI engine reads it.
   */
  familyHistory?: string[];
  /**
   * Everyone else in the family list. Only the AI engine reads it, and only to take their names out of
   * what it sends: each becomes their relation.
   */
  people?: { name: string; relation: string }[];
  /** Every doctor on this person's prescriptions, to be taken out of what is sent in the same way. */
  doctors?: string[];
};

/** One thing the assistant says, and where the interview has got to. */
export type EngineTurn = {
  message: string;
  /** Tap-to-answer choices for `message`. Empty means the person types a free answer. */
  options: string[];
  /** Questions answered so far. The complaint is not a question and is not counted. */
  answered: number;
  /** How many questions the engine asks before it gives a result. */
  expected: number;
  /** The person's first reply, returned once, on the turn that follows it. */
  complaint?: string;
  /** Present on the last turn only. The check-in is over once a turn carries a result. */
  result?: TriageSuggestion;
};

/**
 * One engine instance runs one check-in: create a new one for each. The conversation goes
 *
 * 1. `start()` returns the opening line (no options, nothing answered).
 * 2. The first `reply()` is the complaint. The turn it returns carries `complaint` and the
 *    first question.
 * 3. Each later `reply()` answers the question just asked and returns the next, until a turn
 *    carries `result`. A reply that does not settle the question (an unclear answer, or "I will
 *    describe it") may instead return a follow-up turn about the same question; `answered` does
 *    not move until the question is settled.
 *
 * After a turn carries a result, `reply()` returns that same turn again. A reply that is still being
 * worked out when the check-in ends, or when a newer reply is asked for, changes nothing.
 */
export interface CareEngine {
  start(ctx: CareContext): Promise<EngineTurn>;
  reply(text: string): Promise<EngineTurn>;
  /**
   * Optional. Carries on a check-in that was left unfinished, from the messages saved with it, with
   * no replay and no network. Returns the last assistant message with its saved options and how many
   * questions have been answered. An engine without it is resumed by replaying the person's replies.
   */
  resume?(ctx: CareContext, stored: { role: 'user' | 'assistant'; text: string; options: string[] }[]): Promise<EngineTurn>;
}
