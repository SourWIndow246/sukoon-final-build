// The state and saving behind the care chat. It opens (or resumes) a check-in, passes each answer
// to the engine, and writes every turn to the database before the screen shows it as sent. The
// screens only draw what this returns.
//
// An emergency is the exception to everything here. Its words are taken whatever else is going on (a
// reply on its way, one that failed, the smart chat resting), the red result is worked out on the
// phone, and it is on the screen before it is saved.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';

import { useDb } from '../db/DbProvider';
import { deleteCheckin, getCheckin, type MessageRole } from '../db/checkins';
import { getMember } from '../db/members';
import { conversationLanguage } from '../domain/language';
import type { Lang, Member, TriageSuggestion } from '../domain/types';
import type { CareEngine, EngineTurn } from '../engine/CareEngine';
import { useLang } from '../i18n';
import { currentWeather, type Weather } from '../weather/weather';
import {
  addLateWeather,
  beginCheckin,
  carryOnInPractice,
  emergencyTurn,
  kindOf,
  openCheckin,
  persistReply,
  readStartLanguage,
  reopenCheckin,
  saveAnswer,
  saveEmergency,
  takeBackAnswer,
  type Lost,
  type OpenSession,
  type ResumeOffer,
  type SavedMessage,
} from './careSession';
import { isAiLimitError } from '../ai/aiLimit';
import { hasUrgentWords } from '../domain/urgent';
import { chooseEngineKind, restAiToday, type EngineKind } from './engineChoice';

/**
 * How long new answer buttons ignore a tap (`pick`): the second tap of a slow double tap would
 * otherwise answer the next question, which appears in the same place.
 */
export const ANSWER_GUARD_MS = 400;

/**
 * How long a new chat waits for the weather before it opens. The lookup goes on after that, and what it
 * finds still counts from the next answer on, but the opening line does not mention it.
 */
export const WEATHER_OPEN_MS = 1500;

export type ChatMessage = {
  /** Stable for as long as the screen is open, so a bubble keeps its place and its animation. */
  key: number;
  role: MessageRole;
  text: string;
};

/**
 * `loading`: opening; `member` is there as soon as it is read, so the header can be drawn. `missing`:
 * no such family member. `failed`: could not open. `resume`: an unfinished check-in is waiting for
 * "Continue" or "Start fresh". `chatting`: a check-in is open. `readonly`: its messages can be read and
 * nothing more. Either a smart check-in asked for from History while the smart chat is off or resting, and
 * `startNew` is the way on; or one about someone who has died, and then there is none.
 */
export type ChatStatus = 'loading' | 'missing' | 'failed' | 'resume' | 'chatting' | 'readonly';

/**
 * `save`: the answer could not be saved, so nothing was sent. `reply`: the answer is saved and
 * shown, but the reply to it could not be worked out or saved; `retry()` picks up from there.
 * `limit`: the smart chat has used today's replies; `carryOnPractice()` is the way on.
 * `undo`: the last answer could not be taken back, and is as it was; `undoLast()` tries again.
 */
export type ChatError = 'save' | 'reply' | 'limit' | 'undo';

export type CareChat = {
  status: ChatStatus;
  member: Member | null;
  /** The language for the screen's own words: the start language, then whatever the person writes in. */
  lang: Lang;
  messages: ChatMessage[];
  /** Which engine the open (or waiting) check-in runs on; null until one is known. */
  kind: EngineKind | null;
  /**
   * Tap-to-answer choices for the latest question. Empty when the person types, when the chat is
   * over, and while an answer is being sent, so the buttons of a question never outlive its answer.
   */
  options: string[];
  answered: number;
  expected: number;
  /** Present once the engine has ended the check-in. */
  result: TriageSuggestion | undefined;
  checkinId: string | null;
  /** True while something is being opened, sent or saved. */
  busy: boolean;
  error: ChatError | null;
  /** What the waiting check-in was about, while `status` is `resume`. */
  resumable: { complaint: string; startedAt: string } | null;
  /** True when a red result is on the screen but could not be saved; `retry()` saves it. */
  unsaved: boolean;
  /**
   * Send the person's words. Resolves true once they are saved and shown (the reply comes later: see
   * `busy`), false when nothing was sent: blank text, a chat that is over or busy, a reply waiting to be
   * retried, or an answer that could not be saved (the caller keeps the typed text). Words of an
   * emergency are always taken, also while `busy` or after an `error`, and turn the chat red at once,
   * so the text box and Send must stay usable until there is a result.
   */
  send: (text: string) => Promise<boolean>;
  /** Send a tapped answer. The same as `send`, but a tap on buttons that have only just appeared is ignored. */
  pick: (option: string) => Promise<boolean>;
  /** Whether a tap on an answer counts now, asked at the tap itself, so nothing lights up for one that does not. */
  canPick: () => boolean;
  /** Whether the last answer can be taken back: only in a practice chat, and never once there is a result. */
  canUndo: boolean;
  /** Take back the last answer and ask that question again. */
  undoLast: () => Promise<void>;
  /** Try the step that failed again: opening the chat, or the reply `error` is about. */
  retry: () => Promise<void>;
  /** Carry on the waiting check-in. */
  continueLast: () => Promise<void>;
  /** Leave the waiting check-in as it is and begin a new one. */
  startFresh: () => Promise<void>;
  /**
   * After a result: begin another check-in, with a fresh engine of the kind chosen now. A red that is
   * still `unsaved` is saved first; if it cannot be, it stays on the screen and nothing new begins.
   */
  startNew: () => Promise<void>;
  /**
   * At the smart chat's daily limit, or when it could not reply: begin a practice check-in with what
   * the person first said, leaving the smart one unfinished.
   */
  carryOnPractice: () => Promise<void>;
};

/** The next step of a reply that did not finish. */
type Pending =
  | { kind: 'reply'; text: string }
  | { kind: 'turn'; turn: EngineTurn; before: SavedMessage[] }
  /** A red result that is on the screen and not in the database yet. */
  | { kind: 'emergency'; text: string; turn: EngineTurn; before: SavedMessage[] };

/** One thing being done. `overtaken` is set when an emergency has taken over from it. */
type Task = { overtaken: boolean };

type State = {
  status: ChatStatus;
  kind: EngineKind | null;
  member: Member | null;
  checkinId: string | null;
  messages: ChatMessage[];
  turn: EngineTurn | null;
  startLanguage: Lang;
  error: ChatError | null;
  busy: boolean;
  unsaved: boolean;
  resumable: CareChat['resumable'];
};

/** One empty list, so "no buttons" is the same value from one render to the next. */
const NO_OPTIONS: string[] = [];

const initialState = (startLanguage: Lang): State => ({
  status: 'loading',
  kind: null,
  member: null,
  checkinId: null,
  messages: [],
  turn: null,
  startLanguage,
  error: null,
  busy: false,
  unsaved: false,
  resumable: null,
});

/** What the actions read at the moment they run. State would be a render behind a quick second tap. */
type Live = {
  status: ChatStatus;
  member: Member | null;
  checkinId: string | null;
  startLanguage: Lang;
  /** The turn on the screen; its result, if any, ends the chat. */
  turn: EngineTurn | null;
  /** Everything said in this check-in so far, by either side. */
  thread: SavedMessage[];
  /** An emergency has been taken here, so the chat is red or about to be. */
  red: boolean;
  /** The weather lookup that was still going when this check-in opened. */
  lateWeather: Promise<Weather | null> | null;
  pending: Pending | null;
  offer: ResumeOffer | null;
  /** The smart chat hit its daily limit in this check-in, so nothing more is sent from it. */
  resting: boolean;
  /** Which engine runs this check-in. */
  kind: EngineKind | null;
};

const freshLive = (startLanguage: Lang): Live => ({
  status: 'loading',
  member: null,
  checkinId: null,
  startLanguage,
  turn: null,
  thread: [],
  red: false,
  lateWeather: null,
  pending: null,
  offer: null,
  resting: false,
  kind: null,
});

/** What the person has said in it. */
const saidIn = (thread: SavedMessage[]) => thread.filter(({ role }) => role === 'user').map(({ text }) => text);

/** What it takes to write this check-in again, should its row have gone when a red is saved. */
function lostFrom({ member, kind }: Live, messages: SavedMessage[]): Lost | undefined {
  return member === null ? undefined : { memberId: member.id, practice: kind !== 'ai', messages };
}

/**
 * Run one check-in for `memberId`. `makeEngine` gives a fresh engine of a kind: a new check-in uses
 * the kind chosen at that moment (the AI only when it is allowed and reachable), and one carried on
 * uses the kind it was begun with. `checkinId` opens one unfinished check-in in particular, for a row in
 * History; without it the newest unfinished one is offered. `onRedAfterLeaving` hears of a red reply that
 * came only after the chat had been left, so it can still be shown.
 */
export function useCareChat(
  memberId: string,
  makeEngine: (kind: EngineKind) => CareEngine,
  checkinId?: string,
  onRedAfterLeaving?: (checkinId: string) => void,
): CareChat {
  const db = useDb();
  const redAfterLeaving = useRef(onRedAfterLeaving);
  redAfterLeaving.current = onRedAfterLeaving;
  // What the app speaks, for an account that never chose a language. A ref: a change of language must
  // not open the chat again.
  const appLanguage = useLang();
  const appLanguageRef = useRef(appLanguage);
  useEffect(() => {
    appLanguageRef.current = appLanguage;
  }, [appLanguage]);
  const [state, setState] = useState<State>(() => initialState(appLanguage));

  // The engine of the check-in on the screen; it is set when a check-in is shown.
  const engineRef = useRef<CareEngine | null>(null);
  const makeEngineRef = useRef(makeEngine);
  // A ref, not state: two taps in one frame must see the first already under way.
  const taskRef = useRef<Task | null>(null);
  const keyRef = useRef(0);
  const live = useRef<Live>(freshLive(appLanguage));
  // Which opening of the screen is current, so a slow answer for an earlier one (or one that
  // arrives after the screen has gone) never lands on the wrong chat.
  const run = useRef({ id: 0, alive: true });

  const patch = useCallback((runId: number, change: Partial<State> | ((current: State) => Partial<State>)) => {
    if (!run.current.alive || run.current.id !== runId) return;
    setState((current) => ({ ...current, ...(typeof change === 'function' ? change(current) : change) }));
  }, []);

  /**
   * Read a new assistant message out to a screen reader. This is an explicit announcement, not a live
   * region on the bubble: a live region would also speak a restored thread when it opens and could
   * not tell a new message from a stored one, and it announces unreliably for a view that has only
   * just been added. Callers use it only for a turn that has been saved and is on the screen.
   */
  const announce = useCallback((runId: number, text: string) => {
    if (run.current.alive && run.current.id === runId) AccessibilityInfo.announceForAccessibility(text);
  }, []);

  const bubble = useCallback(
    (role: MessageRole, text: string): ChatMessage => ({ key: ++keyRef.current, role, text }),
    [],
  );

  const setStatus = useCallback(
    (runId: number, status: ChatStatus, change: Partial<State> = {}) => {
      live.current.status = status;
      patch(runId, { ...change, status });
    },
    [patch],
  );

  const show = useCallback(
    (runId: number, session: OpenSession, status: 'chatting' | 'readonly' = 'chatting') => {
      if (!run.current.alive || run.current.id !== runId) return;
      engineRef.current = session.engine;
      live.current = {
        ...live.current,
        member: session.member,
        checkinId: session.checkinId,
        startLanguage: session.startLanguage,
        turn: session.turn,
        thread: session.messages,
        red: session.turn.result?.light === 'red',
        // A saved answer whose reply could not be worked out: `retry` picks up from there.
        pending: session.unanswered === undefined ? null : { kind: 'reply', text: session.unanswered },
        offer: null,
        resting: false,
        kind: session.kind,
      };
      setStatus(runId, status, {
        kind: session.kind,
        member: session.member,
        checkinId: session.checkinId,
        messages: session.messages.map((message) => bubble(message.role, message.text)),
        turn: session.turn,
        startLanguage: session.startLanguage,
        error: session.unanswered === undefined ? null : 'reply',
        unsaved: false,
        resumable: null,
      });
      // Only a chat with nothing said in it yet is new: read out its opening line. A chat that is
      // being carried on is not read out again.
      if (saidIn(session.messages).length === 0) announce(runId, session.messages[session.messages.length - 1].text);
    },
    [announce, bubble, setStatus],
  );

  /** One thing at a time: a second call while another is running does nothing and returns `whenBlocked`. */
  const exclusive = useCallback(
    async <T>(work: (runId: number, task: Task) => Promise<T>, whenBlocked: T): Promise<T> => {
      if (taskRef.current !== null) return whenBlocked;
      const task: Task = { overtaken: false };
      taskRef.current = task;
      const runId = run.current.id;
      patch(runId, { busy: true });
      try {
        return await work(runId, task);
      } finally {
        // An emergency that took over is the one running now, and lets go itself.
        if (taskRef.current === task) {
          taskRef.current = null;
          patch(runId, { busy: false });
        }
      }
    },
    [patch],
  );

  /**
   * The weather for a check-in about to begin. The chat waits for it only a moment; a lookup that takes
   * longer is kept, and the next answer brings its reading in (see `send`).
   */
  const weatherSoon = useCallback(async (): Promise<Weather | null> => {
    const mine = run.current;
    live.current.lateWeather = null;
    const lookup = currentWeather(db).catch(() => null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<'late'>((resolve) => {
      timer = setTimeout(() => resolve('late'), WEATHER_OPEN_MS);
    });
    const found = await Promise.race([lookup, late]);
    clearTimeout(timer);
    if (found !== 'late') return found;
    if (run.current === mine) live.current.lateWeather = lookup;
    return null;
  }, [db]);

  const open = useCallback(
    async (runId: number) => {
      live.current = freshLive(appLanguageRef.current);
      patch(runId, initialState(appLanguageRef.current));
      try {
        const member = await getMember(db, memberId);
        if (member === null) return setStatus(runId, 'missing');
        patch(runId, { member, startLanguage: await readStartLanguage(db, appLanguageRef.current) });

        const opening = await openCheckin(
          db,
          memberId,
          makeEngineRef.current,
          await chooseEngineKind(db),
          weatherSoon,
          checkinId,
          appLanguageRef.current,
        );
        if (opening.kind === 'missing') return setStatus(runId, 'missing');
        if (opening.kind === 'ready') return show(runId, opening.session);
        if (opening.kind === 'read') return show(runId, opening.session, 'readonly');

        const { offer } = opening;
        live.current.offer = offer;
        live.current.member = offer.member;
        live.current.startLanguage = offer.startLanguage;
        setStatus(runId, 'resume', {
          kind: kindOf(offer.checkin),
          member: offer.member,
          startLanguage: offer.startLanguage,
          resumable: { complaint: offer.checkin.complaint, startedAt: offer.checkin.startedAt },
        });
      } catch {
        setStatus(runId, 'failed');
      }
    },
    [checkinId, db, memberId, patch, setStatus, show, weatherSoon],
  );

  /** Put a turn on the screen. */
  const showTurn = useCallback(
    (runId: number, turn: EngineTurn, change: Partial<State> = {}) => {
      if (run.current.id !== runId) return;
      live.current.turn = turn;
      live.current.thread = [...live.current.thread, { role: 'assistant', text: turn.message }];
      if (turn.result?.light === 'red') live.current.red = true;
      patch(runId, (current) => ({
        messages: [...current.messages, bubble('assistant', turn.message)],
        turn,
        error: null,
        ...change,
      }));
      announce(runId, turn.message);
    },
    [announce, bubble, patch],
  );

  /** Show the check-in as it is stored now, with its result if it has one: something else has written to it. */
  const reload = useCallback(
    async (runId: number) => {
      const { member, checkinId: openId, startLanguage } = live.current;
      if (!run.current.alive || run.current.id !== runId || member === null || openId === null) return;
      const session = await reopenCheckin(db, member, openId, makeEngineRef.current, startLanguage);
      if (session === null) return open(runId);
      show(runId, session);
    },
    [db, open, show],
  );

  /** Work out the reply to `step`, save it, and show it. A failure is remembered so `retry` can resume it. */
  const advance = useCallback(
    async (runId: number, step: Exclude<Pending, { kind: 'emergency' }>, task: Task) => {
      // This chat's own state, which a reply that comes after the screen has moved on must not mix up.
      const here = live.current;
      const { checkinId: openId } = here;
      const engine = engineRef.current;
      if (openId === null || engine === null) return;

      let turn: EngineTurn;
      if (step.kind === 'reply') {
        try {
          turn = await engine.reply(step.text);
        } catch (error) {
          if (task.overtaken) return;
          if (isAiLimitError(error)) {
            // The answer stays saved in this check-in, unanswered, for another day.
            here.resting = true;
            here.pending = null;
            patch(runId, { error: 'limit' });
            await restAiToday(db).catch(() => undefined);
            return;
          }
          here.pending = step;
          patch(runId, { error: 'reply' });
          return;
        }
      } else {
        turn = step.turn;
      }
      // An emergency came while this was on its way: the chat is red, and stays red.
      if (task.overtaken) return;

      let saved: boolean;
      const before = here.thread;
      // A reply can take most of a minute, and the person may have gone by then. A red is still shown to
      // them; the page for one that could not be saved has Call 112 first.
      const red = turn.result?.light === 'red';
      const left = () => !run.current.alive || run.current.id !== runId;
      try {
        saved = await persistReply(db, openId, turn, lostFrom(here, before));
      } catch {
        if (task.overtaken) return;
        here.pending = { kind: 'turn', turn, before };
        // A red is shown whether or not it could be saved.
        if (!red) patch(runId, { error: 'reply' });
        else if (!left()) showTurn(runId, turn, { unsaved: true });
        else {
          // The last try on leaving has gone by already, so this is one more.
          await persistReply(db, openId, turn, lostFrom(here, before)).catch(() => false);
          // Records that cannot be read at all are closed: the person has logged out, and whoever has the
          // phone now must not be shown this.
          const theirs = await getCheckin(db, openId).then(() => true, () => false);
          if (theirs) redAfterLeaving.current?.(openId);
        }
        return;
      }
      if (task.overtaken) return;

      here.pending = null;
      if (saved && red && left()) return redAfterLeaving.current?.(openId);
      if (saved) return showTurn(runId, turn);
      // Not saved when another reply to this answer is already stored (a slow reply that landed after
      // the person came back), or the check-in has its result: show what is stored, not this one.
      try {
        await reload(runId);
      } catch {
        setStatus(runId, 'failed');
      }
    },
    [db, patch, reload, setStatus, showTurn],
  );

  /** Save the red result that is on the screen, trying twice. What still fails waits for `retry`. */
  const keepEmergency = useCallback(
    async (runId: number, openId: string, step: Extract<Pending, { kind: 'emergency' }>) => {
      const here = live.current;
      const save = () => saveEmergency(db, openId, step.text, step.turn, lostFrom(here, step.before));
      try {
        await save().catch(save);
        here.pending = null;
        patch(runId, { unsaved: false });
      } catch {
        here.pending = step;
        patch(runId, { unsaved: true });
      }
    },
    [db, patch],
  );

  /** Save the red that is on the screen, if one still has to be. False when it could not be saved now either. */
  const saveWaitingRed = useCallback(
    async (runId: number): Promise<boolean> => {
      const here = live.current;
      const { pending, checkinId: openId } = here;
      if (pending === null || openId === null) return true;
      if (pending.kind === 'emergency') {
        await keepEmergency(runId, openId, pending);
      } else if (pending.kind === 'turn' && pending.turn.result?.light === 'red') {
        try {
          const saved = await persistReply(db, openId, pending.turn, lostFrom(here, pending.before));
          // Not taken is fine only when a red is there already.
          if (!saved && (await getCheckin(db, openId))?.light !== 'red') return false;
          here.pending = null;
          patch(runId, { unsaved: false });
        } catch {
          // still not saved: the screen goes on saying so
        }
      } else {
        return true;
      }
      return here.pending === null;
    },
    [db, keepEmergency, patch],
  );

  useEffect(() => {
    const mine = { id: run.current.id + 1, alive: true };
    run.current = mine;
    taskRef.current = null;
    void open(mine.id);
    return () => {
      mine.alive = false;
      void saveWaitingRed(mine.id); // the last chance for a red that is not in the database yet
    };
  }, [open, saveWaitingRed]);

  // A red still waiting to be saved is tried again when the app is put away, where Android may end it.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') void saveWaitingRed(run.current.id);
    });
    return () => subscription.remove();
  }, [saveWaitingRed]);

  /**
   * Take the words of an emergency, whatever else is being done: a reply on its way is overtaken and
   * changes nothing when it comes. The red result is shown first and saved after.
   */
  const sendEmergency = useCallback(
    async (text: string): Promise<boolean> => {
      const { status, checkinId: openId, kind, red, turn: before, startLanguage, thread } = live.current;
      if (status !== 'chatting' || openId === null || kind === null || red) return false;
      live.current.red = true; // before anything is awaited, so a double tap is one emergency
      live.current.pending = null;
      if (taskRef.current !== null) taskRef.current.overtaken = true;
      const task: Task = { overtaken: false };
      taskRef.current = task;
      const runId = run.current.id;
      patch(runId, { busy: true });
      try {
        const turn = await emergencyTurn(engineRef.current, text, {
          kind,
          lang: conversationLanguage(saidIn(thread), startLanguage),
          before,
        });
        live.current.thread = [...thread, { role: 'user', text }];
        patch(runId, (current) => ({ messages: [...current.messages, bubble('user', text)] }));
        showTurn(runId, turn);
        await keepEmergency(runId, openId, { kind: 'emergency', text, turn, before: thread });
        return true;
      } finally {
        if (taskRef.current === task) {
          taskRef.current = null;
          patch(runId, { busy: false });
        }
      }
    },
    [bubble, keepEmergency, patch, showTurn],
  );

  /**
   * Bring in the weather that was found after the chat had opened, before the words just said go to the
   * engine. Those are saved and shown by now, so an emergency can be typed while this waits.
   */
  const takeLateWeather = useCallback(
    async (task: Task) => {
      const here = live.current;
      const { lateWeather, member, checkinId: openId, startLanguage, kind } = here;
      if (lateWeather === null || member === null || openId === null || kind === null) return;
      const weather = await lateWeather;
      here.lateWeather = null;
      if (weather === null || task.overtaken) return;
      const engine = makeEngineRef.current(kind);
      const added = await addLateWeather(db, { member, checkinId: openId, startLanguage }, engine, weather).catch(() => false);
      if (added && !task.overtaken) engineRef.current = engine;
    },
    [db],
  );

  const send = useCallback(
    (raw: string): Promise<boolean> => {
      const text = raw.trim();
      // The age matters: a baby who takes no milk is an emergency.
      if (text !== '' && hasUrgentWords(text, live.current.member ?? {})) return sendEmergency(text);

      return new Promise<boolean>((resolve, reject) => {
        // Answered as soon as the words are saved: the reply can take most of a minute, and until then
        // the text box must be free for an emergency.
        void exclusive(async (runId, task) => {
          const { status, turn, pending, resting } = live.current;
          // After the limit only an emergency is taken here. Anything else waits for the practice chat.
          if (text === '' || status !== 'chatting' || live.current.checkinId === null) return false;
          if (turn?.result !== undefined || pending !== null || resting) return false;

          const openId = live.current.checkinId;
          const shownSoFar = keyRef.current;
          patch(runId, { error: null });
          let saved: boolean;
          try {
            saved = await saveAnswer(db, openId, text);
          } catch {
            if (!task.overtaken) patch(runId, { error: 'save' });
            return false;
          }
          if (!saved) {
            // The check-in ended meanwhile (a reply landed from a screen that has gone): show its result.
            if (!task.overtaken) await reload(runId).catch(() => setStatus(runId, 'failed'));
            return false;
          }
          live.current.thread = [...live.current.thread, { role: 'user', text }];
          // An emergency typed while this was being saved is on the screen already; this came before it.
          const mine = bubble('user', text);
          patch(runId, ({ messages }) => ({
            messages: [...messages.filter(({ key }) => key <= shownSoFar), mine, ...messages.filter(({ key }) => key > shownSoFar)],
          }));
          resolve(true);
          await takeLateWeather(task);
          if (!task.overtaken) await advance(runId, { kind: 'reply', text }, task);
          return true;
        }, false).then(resolve, reject);
      });
    },
    [advance, bubble, db, exclusive, patch, reload, sendEmergency, setStatus, takeLateWeather],
  );

  const retry = useCallback(
    () =>
      exclusive(async (runId, task) => {
        const { status, pending, checkinId: openId } = live.current;
        if (status === 'failed') return open(runId);
        if (status !== 'chatting' || pending === null || openId === null) return;
        // A red is on the screen already; only the saving is left.
        if (live.current.red || pending.kind === 'emergency') return void (await saveWaitingRed(runId));
        patch(runId, { error: null });
        await advance(runId, pending, task);
      }, undefined),
    [advance, exclusive, open, patch, saveWaitingRed],
  );

  const continueLast = useCallback(
    () =>
      exclusive(async (runId, task) => {
        const { offer } = live.current;
        if (live.current.status !== 'resume' || offer === null) return;
        try {
          // Looked at again, because a reply may have landed while the question was on the screen.
          const now = await getCheckin(db, offer.checkin.id);
          if (now === null) return await open(runId);
          // A smart check-in is carried on only while the smart chat is still chosen; if that was
          // withdrawn since the offer, nothing of it is sent and the chat opens afresh instead.
          if (now.endedAt === null && kindOf(now) === 'ai' && (await chooseEngineKind(db)) !== 'ai') {
            return await open(runId);
          }
          // Otherwise the check-in's own kind decides which engine carries it on.
          const session = await reopenCheckin(db, offer.member, now.id, makeEngineRef.current, offer.startLanguage);
          if (session === null) return await open(runId);
          show(runId, session);
          if (session.unanswered === undefined) return;
          // The chat is open while the missing reply is worked out, so an emergency can be typed.
          patch(runId, { error: null });
          await advance(runId, { kind: 'reply', text: session.unanswered }, task);
        } catch {
          setStatus(runId, 'failed');
        }
      }, undefined),
    [advance, db, exclusive, open, patch, setStatus, show],
  );

  /** Begin a check-in and show it, unless an emergency was taken in the old one meanwhile: that stays. */
  const beginAndShow = useCallback(
    async (runId: number, task: Task, begin: () => Promise<OpenSession>) => {
      try {
        const session = await begin();
        if (task.overtaken) return void (await deleteCheckin(db, session.checkinId).catch(() => undefined));
        show(runId, session);
        // What the person said came with it, so the question that follows is new.
        if (session.messages.length > 1) announce(runId, session.turn.message);
      } catch {
        if (!task.overtaken) setStatus(runId, 'failed');
      }
    },
    [announce, db, setStatus, show],
  );

  const startFresh = useCallback(
    () =>
      exclusive(async (runId, task) => {
        const { offer } = live.current;
        if (live.current.status !== 'resume' || offer === null) return;
        await beginAndShow(runId, task, async () => {
          const kind = await chooseEngineKind(db);
          return beginCheckin(db, offer.member, makeEngineRef.current(kind), kind, offer.startLanguage, await weatherSoon());
        });
      }, undefined),
    [beginAndShow, db, exclusive, weatherSoon],
  );

  const startNew = useCallback(
    () =>
      exclusive(async (runId, task) => {
        const { member } = live.current;
        if (member === null || member.passedAway || !(await saveWaitingRed(runId))) return;
        await beginAndShow(runId, task, async () => {
          // The language and the engine choice may have changed since this chat opened.
          const startLanguage = await readStartLanguage(db, appLanguageRef.current);
          const kind = await chooseEngineKind(db);
          return beginCheckin(db, member, makeEngineRef.current(kind), kind, startLanguage, await weatherSoon());
        });
      }, undefined),
    [beginAndShow, db, exclusive, saveWaitingRed, weatherSoon],
  );

  const carryOnPractice = useCallback(
    () =>
      exclusive(async (runId, task) => {
        const { member, resting, kind, pending, red, checkinId: openId } = live.current;
        // At the daily limit, or when a smart chat could not reply: never from a practice chat.
        const replyFailed = kind === 'ai' && pending?.kind === 'reply';
        if (member === null || red || (!resting && !replyFailed)) return;
        await beginAndShow(runId, task, async () => {
          const startLanguage = await readStartLanguage(db, appLanguageRef.current);
          // The weather this began in, or else a new lookup.
          const began = openId === null ? null : await getCheckin(db, openId);
          const weather = began?.weather ?? (await weatherSoon());
          return carryOnInPractice(db, member, openId, makeEngineRef.current('practice'), startLanguage, weather);
        });
      }, undefined),
    [beginAndShow, db, exclusive, weatherSoon],
  );

  const undoLast = useCallback(
    () =>
      exclusive(async (runId, task) => {
        const { status, kind, member, checkinId: openId, startLanguage, pending, turn } = live.current;
        if (status !== 'chatting' || kind !== 'practice' || member === null || openId === null) return;
        if (pending !== null || turn?.result !== undefined) return;
        const engine = makeEngineRef.current('practice');
        let session: OpenSession | null;
        try {
          session = await takeBackAnswer(db, { member, checkinId: openId, startLanguage }, engine);
        } catch {
          return patch(runId, { error: 'undo' }); // nothing was taken back
        }
        if (session === null) return;
        // An emergency was saved in the check-in as it was, so that one stays.
        if (task.overtaken) return void (await deleteCheckin(db, session.checkinId).catch(() => undefined));
        const { messages, turn: asked, checkinId: id } = session;
        engineRef.current = engine;
        live.current.checkinId = id;
        live.current.turn = asked;
        live.current.thread = messages;
        // The bubbles that stay keep their keys, so they do not rise in again.
        patch(runId, (current) => ({
          checkinId: id,
          messages: current.messages.slice(0, messages.length),
          turn: asked,
          error: null,
        }));
        announce(runId, asked.message);
        await deleteCheckin(db, openId).catch(() => undefined);
      }, undefined),
    [announce, db, exclusive, patch],
  );

  const lang = useMemo(
    () =>
      conversationLanguage(
        state.messages.filter((message) => message.role === 'user').map((message) => message.text),
        state.startLanguage,
      ),
    [state.messages, state.startLanguage],
  );

  const { turn } = state;
  const waitingForRetry = state.error === 'reply' || state.error === 'limit';
  const chatting = state.status === 'chatting' && turn !== null && turn.result === undefined;
  const options = chatting && !waitingForRetry && !state.busy ? turn.options : NO_OPTIONS;

  // When the buttons now on the screen appeared. A time, not an animation, so it is the same with
  // reduced motion.
  const optionsSince = useRef(0);
  useEffect(() => {
    if (options.length > 0) optionsSince.current = Date.now();
  }, [options]);
  const canPick = useCallback(() => {
    if (taskRef.current !== null) return false;
    const shownFor = Date.now() - optionsSince.current;
    return shownFor < 0 || shownFor >= ANSWER_GUARD_MS;
  }, []);
  const pick = useCallback(async (option: string) => canPick() && send(option), [canPick, send]);

  return {
    status: state.status,
    member: state.member,
    lang,
    messages: state.messages,
    kind: state.kind,
    options,
    answered: turn?.answered ?? 0,
    expected: turn?.expected ?? 0,
    result: turn?.result,
    checkinId: state.checkinId,
    busy: state.busy,
    error: state.error,
    resumable: state.resumable,
    unsaved: state.unsaved,
    send,
    pick,
    canPick,
    canUndo:
      chatting &&
      state.kind === 'practice' &&
      (state.error === null || state.error === 'undo') &&
      !state.busy &&
      state.messages.some((message) => message.role === 'user') &&
      state.messages[state.messages.length - 1].role === 'assistant',
    undoLast,
    retry,
    continueLast,
    startFresh,
    startNew,
    carryOnPractice,
  };
}
