// The practice care engine: a fixed eight-question interview with a simple scoring rule.
// It is clearly a stand-in. Every result it gives is marked `practice: true`, and a real
// engine will replace it behind the same `CareEngine` interface.
//
// Pure logic: no randomness and no clock. The time comes in through `start(ctx)`.

import {
  closingMessage,
  coldTip,
  emergencyResult,
  heatTip,
  infantAgeQuestion,
  openingMessage,
  ownWordsLine,
  pleaseTapBestLine,
  pleaseTapLine,
  practiceResult,
} from '../domain/careCopy';
import { hasColdBodyWords, hasFeverWords, needsCaution } from '../domain/caution';
import { detectLanguage } from '../domain/language';
import { QUESTION_COUNT, findOptionIndex, questionBanks } from '../domain/questions';
import type { Lang, Light, Member } from '../domain/types';
import { hasSelfHarmWords, hasUrgentWords, normaliseForMatching } from '../domain/urgent';
import { isCold, isHot, type Weather } from '../weather/weather';
import type { CareContext, CareEngine, EngineTurn } from './CareEngine';

// Which answers count. Questions and options are numbered from 0, in every language, so a
// score never depends on the language an answer was given in.

/** Question 1: "Are there any emergency warning signs now?" */
const EMERGENCY_QUESTION = 0;
/** Its options: "None of these", "Yes · one of these", "Not sure". */
const NONE_OPTION = 0;
const YES_OPTION = 1;
const NOT_SURE_OPTION = 2;

/**
 * Splits a reply into words. Anything that is not a letter or a combining mark ends a word, so
 * punctuation, emoji, digits, zero-width and fullwidth marks never hide one ("yes👍", "हा\u0901।").
 * Built at run time so an engine without Unicode property escapes falls back to Latin and
 * Devanagari letters instead of failing to load.
 */
const NOT_A_LETTER = ((): RegExp => {
  try {
    return new RegExp('[^\\p{L}\\p{M}]+', 'u');
  } catch {
    return /[^a-z\u00C0-\u024F\u0900-\u0963\u0971-\u097F]+/;
  }
})();

function wordsOf(reply: string): string[] {
  return normaliseForMatching(reply)
    .split(NOT_A_LETTER)
    .filter((word) => word !== '');
}

// How a typed reply to the emergency question is read (final review C1, rulings R1 and R1b). Only a
// clear no carries on with no penalty: only no words, or a leading no with no yes word. A yes word or
// a named warning sign is yes; anything else is unclear.

/** Words that say no. नही\u0902 is accepted with either nasal mark or none. */
const NO_WORDS = new Set(['no', 'nope', 'nahi', 'nahin', 'nhi', 'nai', 'na', 'naa', 'none', 'नही\u0902', 'नही\u0901', 'नही', 'ना']);
/** Polite words that go with either answer: "ji haan" is yes, "ji nahi" is no. */
const POLITE_WORDS = new Set(['ji', 'jee', 'जी']);
/**
 * Words that may stand beside a no without changing it: the polite words, "kuch" / "koi" ("kuch
 * nahi", "koi nahi", and कुछ / कोई in Hindi), and the words of the "None of these" option in every
 * language ("No, none of these", "inmein se kuch nahi").
 */
const BESIDE_NO = new Set([
  ...POLITE_WORDS,
  'kuch',
  'koi',
  'कुछ',
  'कोई',
  ...Object.values(questionBanks).flatMap((bank) => wordsOf(bank[EMERGENCY_QUESTION].options[NONE_OPTION])),
]);
/** Words that say yes. हा\u0901 is accepted with either nasal mark. */
const YES_WORDS = new Set([
  'yes',
  'yeah',
  'yep',
  'yup',
  'haan',
  'han',
  'ha',
  'haa',
  'haanji',
  'hanji',
  'हा\u0901',
  'हा\u0902',
  'हा\u0901जी',
  'हा\u0902जी',
]);
/** Words that name one of the question's warning signs, whole. */
const SIGN_WORDS = new Set(['saans', 'sans', 'saanse', 'seena', 'seene', 'chhati', 'chhaati', 'सीना', 'सीने', 'छाती']);
/** Beginnings of words that name a warning sign: "breath" covers breathe, breathing, breathless. */
const SIGN_STEMS = [
  'breath',
  'chest',
  'faint',
  'behosh',
  'weak',
  'kamzor',
  'kamjor',
  'bleed',
  'khoon',
  'khun',
  'सा\u0901स',
  'सा\u0902स',
  'बेहोश',
  'कमज\u093Cोर',
  'कमजोर',
  'खून',
  'ख\u093Cून',
];

/**
 * "kuch" / "koi" (कुछ / कोई) mean "some" / "any": a reply that starts with one is a no only when a
 * real no word follows ("koi problem nahi"), never on its own ("kuch seene mein dard hai").
 */
const SOMETIMES_NO = new Set(['kuch', 'koi', 'कुछ', 'कोई']);
/** Words that turn a no around: "no, but chest pain since morning". */
const CONTRAST_WORDS = new Set(['but', 'lekin', 'par', 'magar', 'लेकिन', 'पर', 'मगर']);
/** Words that say "I don't know": "nahi pata", "no idea". */
const UNSURE_WORDS = new Set(['pata', 'पता', 'sure', 'idea', 'maloom', 'malum', 'मालूम']);
/** "na" at the end of a sentence is the tag "isn't it?" ("dard hai na"), not a no (device check N2). */
const TAG_WORDS = new Set(['na', 'naa', 'ना']);
/** Words after a sign that say it is fine: "breathing is fine", "saans theek hai". */
const FINE_WORDS = new Set(['fine', 'ok', 'okay', 'normal', 'theek', 'thik', 'ठीक', 'not', 'never']);

const isNo = (word: string) => NO_WORDS.has(word);
const sitsWithNo = (word: string) => isNo(word) || BESIDE_NO.has(word);
const namesSign = (word: string) => SIGN_WORDS.has(word) || SIGN_STEMS.some((stem) => word.startsWith(stem));

/** The words without a last "na" that follows a word not itself part of a no ("ji na" stays a no). */
function withoutTag(words: string[]): string[] {
  const tagged = words.length > 1 && TAG_WORDS.has(words[words.length - 1]) && !sitsWithNo(words[words.length - 2]);
  return tagged ? words.slice(0, -1) : words;
}

/** The words of a reply, one list for each clause: commas, full stops and the like end a clause. */
function clausesOf(reply: string): string[][] {
  return reply
    .split(/[,.;:!?।\n]+/)
    .map((clause) => withoutTag(wordsOf(clause)))
    .filter((words) => words.length > 0);
}

/**
 * True when the text names a warning sign that it does not deny in the same clause: "he is
 * bleeding" does, "no bleeding", "seene mein dard nahi" and "saans theek hai" do not (device check
 * N1 and N3). A no word up to two words before the sign, or a no or fine word after it, denies it.
 */
function namesUndeniedSign(text: string): boolean {
  return clausesOf(text).some((words) =>
    words.some((word, index) => {
      if (!namesSign(word)) return false;
      const denied =
        words.slice(Math.max(0, index - 2), index).some(isNo) ||
        words.slice(index + 1).some((after) => isNo(after) || FINE_WORDS.has(after));
      return !denied;
    }),
  );
}

/** How a typed reply to the emergency question reads. */
type EmergencyReading = 'no' | 'yes' | 'not sure' | 'unclear';

function readEmergencyReply(reply: string): EmergencyReading {
  const words = withoutTag(wordsOf(reply));
  const hasYesWord = words.some((word) => YES_WORDS.has(word));

  // A clear no: every word belongs with a no, and at least one of them really is no.
  if (words.length > 0 && words.every(sitsWithNo) && words.some(isNo)) return 'no';

  // A leading no with no yes word is a no when it names no sign, or denies the signs it names:
  // "no chest pain", "nahi hai" (ruling R1b). It is turned around when a "but" is followed by a
  // sign. "nahi pata" / "no idea", or a sign it does not deny ("no, he is bleeding", device check
  // N1), is "Not sure". The backstop has already caught real danger ("nahi, saans nahi aa rahi").
  const [first, second] = words;
  const leadingNo =
    first !== undefined && !hasYesWord && (isNo(first) || (SOMETIMES_NO.has(first) && words.some(isNo)));
  if (leadingNo) {
    const contrast = words.findIndex((word) => CONTRAST_WORDS.has(word));
    if (contrast !== -1 && words.slice(contrast + 1).some(namesSign)) return 'yes';
    if (words.some((word) => UNSURE_WORDS.has(word))) return 'not sure';
    return namesUndeniedSign(reply) ? 'not sure' : 'no';
  }

  // "ji" / "जी" at the start is yes unless a no word follows it, as in "ji nahi".
  const politeYes = first !== undefined && POLITE_WORDS.has(first) && (second === undefined || !sitsWithNo(second));
  if (politeYes || hasYesWord || words.some(namesSign)) return 'yes';

  return 'unclear';
}

/** Points for each option of the questions that score; every other question scores 0. */
const OPTION_POINTS: Record<number, readonly number[]> = {
  // Question 4, how bad: Mild, Moderate, Severe
  3: [0, 1, 2],
  // Question 5, trend: Improving, Staying the same, Getting worse, Not sure. "Not sure" scores 1
  // (ruling R2b), so a check-in never ends green on it.
  4: [0, 0, 1, 1],
  // Question 7, drinking / eating / urine: All as usual, Drinking or eating less, Much less urine,
  // Not sure (1, as above)
  6: [0, 1, 2, 1],
};

/** Question 7, drinking / eating / urine: the options that mean "less than usual". */
const INTAKE_QUESTION = 6;
const LESS_INTAKE_OPTIONS: readonly number[] = [1, 2];
/** Hot weather makes drinking or eating less, or much less urine, count for one point more. */
const HEAT_POINT = 1;

/** The "I will describe them / it" option of questions 6 and 8, by question. */
const DESCRIBE_OPTION: Record<number, number> = { 5: 1, 7: 1 };

/** A baby under one year old can get unwell quickly, so it adds a point. */
const INFANT_POINT = 1;
/** From this age, a person with a long-term condition never gets a green practice result. */
const OLDER_AGE = 60;

/** Under this many months, a fever in a baby is an emergency. */
const YOUNG_BABY_MONTHS = 3;

/** How a typed or tapped reply to "Is the baby less than 3 months old?" reads. */
function readInfantAge(reply: string): 'under' | 'over' | 'unclear' {
  const text = normaliseForMatching(reply).replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966));
  const words = wordsOf(reply);
  const yes = words.some((word) => YES_WORDS.has(word));
  const no = words.some(isNo);
  // Months first, so "5 months 10 days" is not read as days.
  const months = /(\d+)\s*(?:months?|mahin|maheen|महीन|माह)/.exec(text);
  if (months !== null) return Number(months[1]) < YOUNG_BABY_MONTHS ? 'under' : 'over';
  // With a no, days are how long the fever has lasted: "No, fever for 3 days".
  if (!no && /\d\s*(?:days?|weeks?|din|haf?ta|hafte|दिन|हफ़?्त|सप्ताह)/.test(text)) {
    const count = Number(/\d+/.exec(text)?.[0]);
    const days = /\d\s*(?:days?|din|दिन)/.test(text) ? count : count * 7;
    return days < YOUNG_BABY_MONTHS * 30 ? 'under' : 'over';
  }
  if (yes === no || words.some((word) => UNSURE_WORDS.has(word))) return 'unclear';
  return yes ? 'under' : 'over';
}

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
  /** The weather when the check-in began; the same on a replay, because it is stored with it. */
  weather: Weather | undefined;
  /** `complaint`: waiting for the complaint. `questions`: interviewing. `done`: result given. */
  phase: 'complaint' | 'questions' | 'done';
  /** Questions answered so far; also the index of the question currently asked. */
  answered: number;
  score: number;
  /** The question now asked has already been asked again after an unclear reply. */
  askedAgain: boolean;
  /** "I will describe them / it" was tapped: the next reply is the description. */
  describing: boolean;
  /**
   * The result can never be green: "Not sure" (or unclear twice) at the emergency question, a
   * leading no beside a sign it does not deny, a description that names a sign, words a doctor should
   * look at anywhere (see caution.ts), or an older person with a long-term condition.
   */
  neverGreen: boolean;
  /** The baby's-age question: not asked, asked (with the turn it is holding back), or settled. */
  infantAge: { state: 'unasked' | 'settled' } | { state: 'asked'; held: EngineTurn; again: boolean };
  /** The turn most recently returned. */
  turn: EngineTurn;
};

/** Whether the reply is a tap on one of the current question's options, whose words are the app's own. */
const isTap = (session: Session, reply: string) =>
  session.phase === 'questions' && !session.describing && findOptionIndex(session.answered, reply) !== -1;

export class PracticeEngine implements CareEngine {
  private session: Session | undefined;

  async start(ctx: CareContext): Promise<EngineTurn> {
    const turn: EngineTurn = {
      message: openingMessage(ctx.member.name, ctx.lastCheckin, ctx.now, ctx.lang, ctx.weather, ctx.latestPrescription),
      options: [],
      answered: 0,
      expected: QUESTION_COUNT,
    };
    this.session = {
      member: ctx.member,
      lang: ctx.lang,
      weather: ctx.weather,
      phase: 'complaint',
      answered: 0,
      score: 0,
      askedAgain: false,
      describing: false,
      neverGreen: ctx.member.age >= OLDER_AGE && ctx.member.conditions.length > 0,
      infantAge: { state: ctx.member.age < 1 ? 'unasked' : 'settled' },
      turn,
    };
    return turn;
  }

  async reply(text: string): Promise<EngineTurn> {
    const session = this.session;
    if (!session) throw new Error('PracticeEngine: call start() before reply()');

    const reply = text.trim();
    // A finished check-in stays finished, and a blank reply answers nothing.
    const { infantAge } = session;
    if ((session.phase === 'done' && infantAge.state !== 'asked') || reply === '') return session.turn;

    session.lang = detectLanguage(reply, session.lang);
    if (infantAge.state === 'asked') {
      session.turn = this.takeInfantAge(session, infantAge, reply);
      return session.turn;
    }
    if (needsCaution(reply, session.member) && !isTap(session, reply)) session.neverGreen = true;
    const turn = session.phase === 'complaint' ? this.takeComplaint(session, reply) : this.takeAnswer(session, reply);
    session.turn = this.askInfantAge(session, reply, turn);
    return session.turn;
  }

  /**
   * A fever, or a cold body, in a baby under one, the first time it is mentioned: ask whether the baby is under 3
   * months before anything else, holding back the turn that was due. A red result is never held.
   */
  private askInfantAge(session: Session, reply: string, due: EngineTurn): EngineTurn {
    if (session.infantAge.state !== 'unasked' || due.result?.light === 'red' || !(hasFeverWords(reply) || hasColdBodyWords(reply))) return due;
    const { complaint, ...held } = due;
    session.infantAge = { state: 'asked', held, again: false };
    return {
      ...infantAgeQuestion(session.lang),
      answered: due.answered,
      expected: QUESTION_COUNT,
      ...(complaint === undefined ? {} : { complaint }),
    };
  }

  /** Under 3 months, or unclear twice, is red. Otherwise the turn held back comes now. */
  private takeInfantAge(session: Session, asked: { held: EngineTurn; again: boolean }, reply: string): EngineTurn {
    if (hasUrgentWords(reply, session.member)) return this.finish(session, 'red', { selfHarm: hasSelfHarmWords(reply) });
    const reading = readInfantAge(reply);
    if (reading === 'unclear' && !asked.again) {
      session.infantAge = { state: 'asked', held: asked.held, again: true };
      const question = infantAgeQuestion(session.lang);
      return {
        ...question,
        message: `${pleaseTapLine(session.lang)} ${question.message}`,
        answered: asked.held.answered,
        expected: QUESTION_COUNT,
      };
    }
    session.infantAge = { state: 'settled' };
    return reading === 'over' ? asked.held : this.finish(session, 'red');
  }

  private takeComplaint(session: Session, complaint: string): EngineTurn {
    if (hasUrgentWords(complaint, session.member)) {
      return this.finish(session, 'red', { complaint, selfHarm: hasSelfHarmWords(complaint) });
    }
    session.phase = 'questions';
    return { ...this.question(session), complaint };
  }

  private takeAnswer(session: Session, reply: string): EngineTurn {
    // Urgent words anywhere end the check-in at once. The reply is not counted as an answer.
    if (hasUrgentWords(reply, session.member)) return this.finish(session, 'red', { selfHarm: hasSelfHarmWords(reply) });

    // The description asked for after "I will describe them / it": it has passed the backstop. A
    // warning sign it names, and does not deny, keeps the result from being green (device check N3).
    if (session.describing) {
      session.describing = false;
      if (namesUndeniedSign(reply)) session.neverGreen = true;
      return this.next(session);
    }

    const asked = session.answered;
    const option = findOptionIndex(asked, reply);
    if (asked === EMERGENCY_QUESTION) return this.takeEmergencyAnswer(session, reply, option);

    const points = OPTION_POINTS[asked];
    if (points !== undefined) {
      // Free text that matches no option is asked again once, with the buttons. Typed again, it
      // counts as the most concerning option: green needs every scored answer tapped.
      if (option === -1 && !session.askedAgain) return this.askAgain(session, pleaseTapBestLine(session.lang));
      session.score += option === -1 ? Math.max(...points) : (points[option] ?? 0);
      // In hot weather (feels like 38 or more), "Drinking or eating less" or "Much less urine" adds
      // one more point: those answers are more worrying when the body is losing water to the heat.
      const lessIntake = asked === INTAKE_QUESTION && LESS_INTAKE_OPTIONS.includes(option);
      if (lessIntake && session.weather !== undefined && isHot(session.weather)) session.score += HEAT_POINT;
      return this.next(session);
    }

    if (option !== -1 && option === DESCRIBE_OPTION[asked]) {
      session.describing = true;
      return { message: ownWordsLine(session.lang), options: [], answered: asked, expected: QUESTION_COUNT };
    }
    return this.next(session);
  }

  /**
   * Question 1. A tap on "None of these", or a clear no typed (a leading no included), carries on
   * with no penalty. "Yes", a yes word or a named warning sign is red at once; after a leading no, a
   * sign is red only after "but", and one the reply does not deny keeps the result from being green.
   * "Not sure", typed or tapped, carries on but keeps the result from being green.
   * Anything else is asked again once; unclear twice counts as "Not sure".
   */
  private takeEmergencyAnswer(session: Session, reply: string, option: number): EngineTurn {
    let reading: EmergencyReading;
    if (option === NONE_OPTION) reading = 'no';
    else if (option === YES_OPTION) reading = 'yes';
    else if (option === NOT_SURE_OPTION) reading = 'not sure';
    else reading = readEmergencyReply(reply);

    if (reading === 'yes') {
      session.answered += 1;
      return this.finish(session, 'red');
    }
    if (reading === 'unclear' && !session.askedAgain) return this.askAgain(session, pleaseTapLine(session.lang));
    if (reading !== 'no') session.neverGreen = true;
    return this.next(session);
  }

  /** Count the question just answered, then ask the next one or give the result. */
  private next(session: Session): EngineTurn {
    session.answered += 1;
    session.askedAgain = false;
    if (session.answered < QUESTION_COUNT) return this.question(session);

    const infant = session.member.age < 1 ? INFANT_POINT : 0;
    const light = lightFor(session.score + infant);
    return this.finish(session, light === 'green' && session.neverGreen ? 'yellow' : light);
  }

  /** The turn that asks the next unanswered question, in the current language. */
  private question(session: Session): EngineTurn {
    const { message, options } = questionBanks[session.lang][session.answered];
    return { message, options: [...options], answered: session.answered, expected: QUESTION_COUNT };
  }

  /** The current question once more, after `line`, with its buttons. Nothing is counted. */
  private askAgain(session: Session, line: string): EngineTurn {
    session.askedAgain = true;
    const turn = this.question(session);
    return { ...turn, message: `${line} ${turn.message}` };
  }

  /**
   * The result for a light. When it is very hot or cold, a green result starts with a tip and a
   * yellow one has it right after its first line. Red has none: it is only about getting help.
   */
  private resultFor(session: Session, light: Light, selfHarm: boolean) {
    if (light === 'red') return emergencyResult(session.lang, selfHarm);
    const result = practiceResult(light, session.lang, session.member);
    const { weather } = session;
    if (weather === undefined) return result;
    const tip = isHot(weather) ? heatTip(session.lang) : isCold(weather) ? coldTip(session.lang) : undefined;
    if (tip === undefined) return result;
    const at = light === 'green' ? 0 : 1;
    return { ...result, doNow: [...result.doNow.slice(0, at), tip, ...result.doNow.slice(at)] };
  }

  /** The last turn: the closing line and the result. */
  private finish(session: Session, light: Light, extra: { complaint?: string; selfHarm?: boolean } = {}): EngineTurn {
    session.phase = 'done';
    if (session.infantAge.state === 'asked') session.infantAge = { state: 'settled' };
    const turn: EngineTurn = {
      message: closingMessage(light, session.lang),
      options: [],
      answered: session.answered,
      expected: QUESTION_COUNT,
      result: this.resultFor(session, light, extra.selfHarm === true),
    };
    if (extra.complaint !== undefined) turn.complaint = extra.complaint;
    return turn;
  }
}
