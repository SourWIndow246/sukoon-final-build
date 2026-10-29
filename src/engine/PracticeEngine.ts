// The practice care engine: a fixed eight-question interview with a simple scoring rule.
// It is clearly a stand-in. Every result it gives is marked `practice: true`, and a real
// engine will replace it behind the same `CareEngine` interface.
//
// Pure logic: no randomness and no clock. The time comes in through `start(ctx)`.

import { closingMessage, openingMessage, practiceResult } from '../domain/careCopy';
import { detectLanguage } from '../domain/language';
import { QUESTION_COUNT, findOptionIndex, questionBanks } from '../domain/questions';
import type { Lang, Light, Member } from '../domain/types';
import { hasUrgentWords } from '../domain/urgent';
import type { CareContext, CareEngine, EngineTurn } from './CareEngine';

// Which answers count. Questions and options are numbered from 0, in every language, so a
// score never depends on the language an answer was given in.

/** Question 1: "Are there any emergency warning signs now?" */
const EMERGENCY_QUESTION = 0;
/** Its option "Yes · one of these". */
const YES_OPTION = 1;
/**
 * Someone who types a yes word to that question means yes, however they punctuate it: "Yes.",
 * "haan ji", "हाँ।", "yes, chest pain". Only the first word counts. A reply that starts with
 * "no" or "nahi" is never yes. A mixed one such as "haan nahi" does count as yes, because
 * carrying on after a possible yes is the dangerous mistake. Hindi spells हाँ with either nasal mark.
 */
const YES_WORDS = new Set(['yes', 'haan', 'han', 'ha', 'ji', 'हा\u0901', 'हा\u0902', 'जी']);
/** What ends a word: spaces and punctuation, including the Hindi full stop (danda). */
const WORD_END = /[\s,.;:!?()"'\u2018\u2019\u201C\u201D\u2013\u2014\u2026\u00B7\u0964\u0965-]+/;

/**
 * "ji" / "जी" is a polite word that goes with either answer: "ji haan" is yes, but "ji nahi" and
 * "जी नहीं" are the ordinary polite no. So it counts as yes unless the next word is a no word.
 */
const POLITE_WORDS = new Set(['ji', 'जी']);
const NO_WORDS = new Set(['no', 'nahi', 'nahin', 'nai', 'not', 'never', 'नही', 'नही\u0901', 'नही\u0902']);

function startsWithYes(reply: string): boolean {
  const [first, second] = reply.normalize('NFC').toLowerCase().split(WORD_END).filter((word) => word !== '');
  if (first === undefined || !YES_WORDS.has(first)) return false;
  return !(POLITE_WORDS.has(first) && second !== undefined && NO_WORDS.has(second));
}

/** Points for each option of the questions that score; every other question scores 0. */
const OPTION_POINTS: Record<number, readonly number[]> = {
  // Question 4, how bad: Mild, Moderate, Severe
  3: [0, 1, 2],
  // Question 5, trend: Improving, Staying the same, Getting worse, Not sure
  4: [0, 0, 1, 0],
  // Question 7, drinking / eating / urine: All as usual, Drinking or eating less, Much less urine, Not sure
  6: [0, 1, 2, 0],
};

/** A baby under one year old can get unwell quickly, so it adds a point. */
const INFANT_POINT = 1;
const RED_AT = 3;
const YELLOW_AT = 1;

function lightFor(score: number): Light {
  if (score >= RED_AT) return 'red';
  return score >= YELLOW_AT ? 'yellow' : 'green';
}

/** Where one check-in has got to. */
type Session = {
  member: Member;
  lang: Lang;
  /** `complaint`: waiting for the complaint. `questions`: interviewing. `done`: result given. */
  phase: 'complaint' | 'questions' | 'done';
  /** Questions answered so far; also the index of the question currently asked. */
  answered: number;
  score: number;
  /** The turn most recently returned. */
  turn: EngineTurn;
};

export class PracticeEngine implements CareEngine {
  private session: Session | undefined;

  async start(ctx: CareContext): Promise<EngineTurn> {
    const turn: EngineTurn = {
      message: openingMessage(ctx.member.name, ctx.lastCheckin, ctx.now, ctx.lang),
      options: [],
      answered: 0,
      expected: QUESTION_COUNT,
    };
    this.session = { member: ctx.member, lang: ctx.lang, phase: 'complaint', answered: 0, score: 0, turn };
    return turn;
  }

  async reply(text: string): Promise<EngineTurn> {
    const session = this.session;
    if (!session) throw new Error('PracticeEngine: call start() before reply()');

    const reply = text.trim();
    // A finished check-in stays finished, and a blank reply answers nothing.
    if (session.phase === 'done' || reply === '') return session.turn;

    session.lang = detectLanguage(reply, session.lang);
    session.turn = session.phase === 'complaint' ? this.takeComplaint(session, reply) : this.takeAnswer(session, reply);
    return session.turn;
  }

  private takeComplaint(session: Session, complaint: string): EngineTurn {
    if (hasUrgentWords(complaint)) return this.finish(session, 'red', complaint);
    session.phase = 'questions';
    return { ...this.question(session), complaint };
  }

  private takeAnswer(session: Session, reply: string): EngineTurn {
    // Urgent words anywhere end the check-in at once. The reply is not counted as an answer.
    if (hasUrgentWords(reply)) return this.finish(session, 'red');

    const asked = session.answered;
    const option = findOptionIndex(asked, reply);
    session.answered += 1;

    if (asked === EMERGENCY_QUESTION && (option === YES_OPTION || startsWithYes(reply))) {
      return this.finish(session, 'red');
    }

    // Free text matches no option (-1), so it finds no points and scores 0.
    session.score += OPTION_POINTS[asked]?.[option] ?? 0;
    if (session.answered < QUESTION_COUNT) return this.question(session);

    const infant = session.member.age < 1 ? INFANT_POINT : 0;
    return this.finish(session, lightFor(session.score + infant));
  }

  /** The turn that asks the next unanswered question, in the current language. */
  private question(session: Session): EngineTurn {
    const { message, options } = questionBanks[session.lang][session.answered];
    return { message, options: [...options], answered: session.answered, expected: QUESTION_COUNT };
  }

  /** The last turn: the closing line and the result. */
  private finish(session: Session, light: Light, complaint?: string): EngineTurn {
    session.phase = 'done';
    const turn: EngineTurn = {
      message: closingMessage(light, session.lang),
      options: [],
      answered: session.answered,
      expected: QUESTION_COUNT,
      result: practiceResult(light, session.lang, session.member),
    };
    if (complaint !== undefined) turn.complaint = complaint;
    return turn;
  }
}
