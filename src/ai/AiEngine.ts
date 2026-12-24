// The AI care engine: the same `CareEngine` interface as the practice engine, with the questions
// and the result coming from the `care-chat` function. The urgent backstop runs here on the phone
// before every send, so an emergency never waits for the network and is never sent anywhere.
//
// The server checks the request, filters out doses and holds back an early green or yellow result.
// This engine trusts the shape it gets back but copes with a missing or odd field.

import type {
  ChatProfile,
  ChatRequest,
  ModelTurn,
} from '../../supabase/functions/_shared/careChat';
import {
  CONTINUE_LINE,
  MAX_CHARS,
  MAX_MESSAGES,
  MAX_OPTIONS,
  answeredCount,
  needsMoreQuestions,
} from '../../supabase/functions/_shared/careChat';
import { closingMessage, emergencyResult, openingMessage, practiceResult } from '../domain/careCopy';
import { conversationLanguage, detectLanguage } from '../domain/language';
import type { Lang, Light, Member, TriageSuggestion } from '../domain/types';
import { hasSelfHarmWords, hasUrgentWords } from '../domain/urgent';
import type { Weather } from '../weather/weather';
import type { CareContext, CareEngine, EngineTurn } from '../engine/CareEngine';
import { sendCareChat } from './careChatClient';

/** How many questions the progress line expects. The AI decides when to stop; this is only a guide. */
export const AI_EXPECTED = 8;

type Message = ChatRequest['transcript'][number];

/** What the app knows about a member that the AI may see: never the name. */
export function toProfile(member: Member): ChatProfile {
  return {
    relation: member.relation,
    age: member.age,
    gender: member.gender,
    kind: member.kind,
    conditions: [...member.conditions],
    allergies: [...member.allergies],
    medicines: [...member.medicines],
    familyFlags: [...member.familyFlags],
  };
}

/** Where one check-in has got to. */
type Session = {
  ctx: CareContext;
  lang: Lang;
  /** Everything said so far, starting with the opening line; only a successful send extends it. */
  transcript: Message[];
  /** The turn most recently returned. */
  turn: EngineTurn;
  done: boolean;
};

const LIGHTS: readonly string[] = ['green', 'yellow', 'red'];

function textsOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter((item) => item !== '');
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** A step that says to ring for help: 112 or 108, in either kind of digits. */
const RINGS_FOR_HELP = /112|108|११२|१०८/;

/** The steps of a red result: always starting with ringing for help, in the app's words if the model's do not. */
function redSteps(steps: string[], own: string[]): string[] {
  if (steps.length === 0) return own;
  return RINGS_FOR_HELP.test(steps[0]) ? steps : [own[0], ...steps];
}

/** The model's result as a suggestion, with gaps filled from the app's own copy. */
function toSuggestion(raw: Record<string, unknown>, light: Light, lang: Lang, member: Member): TriageSuggestion {
  const suggestion: TriageSuggestion = {
    light,
    heading: textOf(raw.heading),
    reasons: textsOf(raw.reasons),
    doNow: textsOf(raw.doNow),
    watchFor: textsOf(raw.watchFor),
    howToWatch: textsOf(raw.howToWatch),
    doctor: textOf(raw.doctor),
    practice: false,
  };
  if (light === 'red') {
    const emergency = emergencyResult(lang);
    return {
      ...suggestion,
      heading: suggestion.heading || emergency.heading,
      doNow: redSteps(suggestion.doNow, emergency.doNow),
      doctor: suggestion.doctor || emergency.doctor,
    };
  }
  if (suggestion.doNow.length === 0) suggestion.doNow = practiceResult(light, lang, member).doNow;
  return suggestion;
}

/**
 * The result in a model turn, if it has a usable one that may end the check-in now. `held` is true
 * when it was kept back because a green or yellow finish came before enough answers.
 */
function resultOf(
  raw: ModelTurn,
  answered: number,
  lang: Lang,
  member: Member,
): { result?: TriageSuggestion; held: boolean } {
  const result: unknown = raw.result;
  if (raw.done !== true || typeof result !== 'object' || result === null) return { held: false };
  const light = (result as { light?: unknown }).light;
  if (typeof light !== 'string' || !LIGHTS.includes(light)) return { held: false };
  // The server holds an early green or yellow back; this is the same rule, for a turn that slips by.
  if (needsMoreQuestions(raw, answered)) return { held: true };
  return { result: toSuggestion(result as Record<string, unknown>, light as Light, lang, member), held: false };
}

const clip = (text: string) => text.slice(0, MAX_CHARS);

/**
 * What counts as a letter when looking for whole words: Latin (with accents) and Devanagari with its
 * vowel signs. Plain ranges only: the engine on the phone may lack regex lookbehind and Unicode
 * property escapes, and a throw here would break every send.
 */
const LETTER = 'A-Za-z\\u00C0-\\u024F\\u1E00-\\u1EFF\\u0900-\\u0963\\u0971-\\u097F';

const escapeForRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** What stands in for a name that would otherwise end up in the relation itself. */
const NAMELESS_RELATION = 'family member';

/** Names shorter than this are never swapped: a one-letter name would garble every standalone letter. */
const MIN_NAME_CHARS = 2;

/**
 * `text` with the member's name (the whole name, then each word of it) replaced by `replacement`. A
 * word that only contains the name ("Ashanti") is left alone. The character before a match is
 * captured and put back, instead of being looked behind for.
 */
function replaceName(text: string, member: Member, replacement: string): string {
  const full = member.name.trim();
  const words = full.split(/\s+/);
  const names = [full, ...words]
    .filter((name) => name.length >= MIN_NAME_CHARS)
    .sort((a, b) => b.length - a.length);
  if (names.length === 0) return text;
  const pattern = new RegExp(`(^|[^${LETTER}])(?:${names.map(escapeForRegExp).join('|')})(?![${LETTER}])`, 'gi');
  return text.replace(pattern, (_match, before: string) => before + replacement);
}

/**
 * The relation as it may be sent: the relation is free text and can hold the name ("Sunita (wife)"),
 * so the name is taken out of it too. It is also what stands in for the name in the conversation, so
 * it must never carry the name back in.
 */
export function relationOf(member: Member): string {
  return replaceName(member.relation, member, NAMELESS_RELATION).trim() || NAMELESS_RELATION;
}

/**
 * The text with the member's name replaced by their relation. The opening line says the name, so
 * every line sent to the AI goes through this: the name stays on the phone.
 */
function withoutName(text: string, member: Member): string {
  return replaceName(text, member, relationOf(member));
}

/** Doctors' names shorter than this are left alone, for the same reason as MIN_NAME_CHARS. */
const MIN_DOCTOR_CHARS = 3;

/** The text without the prescribing doctor's name, which the opening line says and the AI does not need. */
function withoutDoctor(text: string, doctor: string | undefined): string {
  const name = doctor?.trim() ?? '';
  return name.length < MIN_DOCTOR_CHARS ? text : text.split(name).join('doctor');
}

export class AiEngine implements CareEngine {
  private session: Session | undefined;

  /** `send` reaches the model; tests pass a stand-in, the app passes `sendCareChat`. */
  constructor(private readonly send: (req: ChatRequest) => Promise<ModelTurn> = sendCareChat) {}

  async start(ctx: CareContext): Promise<EngineTurn> {
    const turn: EngineTurn = {
      message: openingMessage(ctx.member.name, ctx.lastCheckin, ctx.now, ctx.lang, ctx.weather, ctx.latestPrescription),
      options: [],
      answered: 0,
      expected: AI_EXPECTED,
    };
    this.session = {
      ctx,
      lang: ctx.lang,
      transcript: [{ role: 'assistant', text: turn.message }],
      turn,
      done: false,
    };
    return turn;
  }

  async resume(
    ctx: CareContext,
    stored: { role: 'user' | 'assistant'; text: string; options: string[] }[],
  ): Promise<EngineTurn> {
    // A person's reply with no answer saved after it was never answered: the check-in is at the
    // assistant's last message, and the person says it again.
    let end = stored.length;
    while (end > 0 && stored[end - 1].role === 'user') end -= 1;
    const kept = stored.slice(0, end);
    if (kept.length === 0) return this.start(ctx);

    const transcript = kept.map(({ role, text }): Message => ({ role, text }));
    const turn: EngineTurn = {
      message: kept[kept.length - 1].text,
      options: [...kept[kept.length - 1].options],
      answered: answeredCount(transcript),
      expected: AI_EXPECTED,
    };
    const userTexts = transcript.filter((m) => m.role === 'user').map((m) => m.text);
    this.session = { ctx, lang: conversationLanguage(userTexts, ctx.lang), transcript, turn, done: false };
    return turn;
  }

  async reply(text: string): Promise<EngineTurn> {
    const session = this.session;
    if (!session) throw new Error('AiEngine: call start() before reply()');

    const reply = text.trim();
    // A finished check-in stays finished, and a blank reply answers nothing.
    if (session.done || reply === '') return session.turn;

    const lang = detectLanguage(reply, session.lang);
    const isComplaint = !session.transcript.some((m) => m.role === 'user');
    const complaint = isComplaint ? { complaint: reply } : {};

    // The backstop first: an emergency is red at once and never leaves the phone.
    if (hasUrgentWords(reply, session.ctx.member)) {
      session.lang = lang;
      return this.settle(session, {
        message: closingMessage('red', lang),
        options: [],
        answered: answeredCount(session.transcript),
        expected: AI_EXPECTED,
        ...complaint,
        result: { ...emergencyResult(lang, hasSelfHarmWords(reply)), practice: false },
      });
    }

    const transcript: Message[] = [...session.transcript, { role: 'user', text: reply }];
    const raw = await this.send(this.request(session, lang, transcript)); // a failure leaves the session as it was

    const answered = answeredCount(transcript);
    const { result, held } = resultOf(raw, answered, lang, session.ctx.member);
    // A held-back finish shows the follow-up question, not the model's closing line.
    const message = held
      ? CONTINUE_LINE[lang]
      : textOf(raw.message) || (result ? closingMessage(result.light, lang) : '');
    if (message === '') throw new Error('AiEngine: the reply had no message');

    session.lang = lang;
    session.transcript = [...transcript, { role: 'assistant', text: message }];
    const turn: EngineTurn = {
      message,
      options: result || held ? [] : textsOf(raw.options).slice(0, MAX_OPTIONS),
      answered,
      expected: AI_EXPECTED,
      ...complaint,
    };
    if (result) turn.result = result;
    return this.settle(session, turn);
  }

  /** Remembers the turn just returned; a turn with a result ends the check-in. */
  private settle(session: Session, turn: EngineTurn): EngineTurn {
    session.turn = turn;
    session.done = turn.result !== undefined;
    return turn;
  }

  private request(session: Session, lang: Lang, transcript: Message[]): ChatRequest {
    const { member, weather, latestPrescription, lastCheckin } = session.ctx;
    const req: ChatRequest = {
      lang,
      profile: {
        ...toProfile(member),
        relation: relationOf(member),
        familyFlags: [...member.familyFlags, ...(session.ctx.familyHistory ?? [])],
      },
      // Only the newest messages fit in one request; a longer chat is not worth failing over.
      // Each message is clipped last, after the name swap, which can make a line longer.
      transcript: transcript
        .slice(-MAX_MESSAGES)
        .map((m) => ({ role: m.role, text: clip(withoutName(withoutDoctor(m.text, latestPrescription?.doctor), member)) })),
    };
    if (weather) req.weather = pickWeather(weather);
    if (latestPrescription) {
      req.prescription = {
        visitDate: latestPrescription.visitDate,
        doctor: '', // never sent; the empty field keeps servers that still expect one working
        medicines: latestPrescription.medicines ?? [],
      };
    }
    if (lastCheckin) {
      req.lastCheckin = { complaint: clip(withoutName(lastCheckin.complaint, member)), light: lastCheckin.light, endedAt: lastCheckin.endedAt };
    }
    return req;
  }
}

const pickWeather = (w: Weather) => ({ tempC: w.tempC, feelsLikeC: w.feelsLikeC, humidity: w.humidity });
