// The state and saving behind the care chat. It opens (or resumes) a check-in, passes each answer
// to the engine, and writes every turn to the database before the screen shows it as sent. The
// screens only draw what this returns.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { useDb } from '../db/DbProvider';
import { addMessage, type MessageRole } from '../db/checkins';
import { conversationLanguage } from '../domain/language';
import type { Lang, Member, TriageSuggestion } from '../domain/types';
import type { CareEngine, EngineTurn } from '../engine/CareEngine';
import { currentWeather } from '../weather/weather';
import {
  beginCheckin,
  kindOf,
  openCheckin,
  persistReply,
  readStartLanguage,
  resumeCheckin,
  type OpenSession,
  type ResumeOffer,
} from './careSession';
import { isAiLimitError } from '../ai/aiLimit';
import { hasUrgentWords } from '../domain/urgent';
import { chooseEngineKind, restAiToday, type EngineKind } from './engineChoice';

export type ChatMessage = {
  /** Stable for as long as the screen is open, so a bubble keeps its place and its animation. */
  key: number;
  role: MessageRole;
  text: string;
};

/**
 * `loading`: opening. `missing`: no such family member. `failed`: could not open. `resume`: an
 * unfinished check-in is waiting for "Continue" or "Start fresh". `chatting`: a check-in is open.
 */
export type ChatStatus = 'loading' | 'missing' | 'failed' | 'resume' | 'chatting';

/**
 * `save`: the answer could not be saved, so nothing was sent. `reply`: the answer is saved and
 * shown, but the reply to it could not be worked out or saved; `retry()` picks up from there.
 * `limit`: the smart chat has used today's replies; `carryOnPractice()` is the way on.
 */
export type ChatError = 'save' | 'reply' | 'limit';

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
  /**
   * Send the person's words. Resolves true once they are saved and shown, false when nothing was
   * sent: blank text, a chat that is over or busy, or an answer that could not be saved (the caller
   * keeps the typed text). A second call before the first finishes does nothing.
   */
  send: (text: string) => Promise<boolean>;
  /** Try the step that failed again: opening the chat, or the reply `error` is about. */
  retry: () => Promise<void>;
  /** Carry on the waiting check-in. */
  continueLast: () => Promise<void>;
  /** Leave the waiting check-in as it is and begin a new one. */
  startFresh: () => Promise<void>;
  /** After a result: begin another check-in, with a fresh engine of the kind chosen now. */
  startNew: () => Promise<void>;
  /**
   * At the smart chat's daily limit, or when it could not reply: begin a practice check-in, leaving
   * the smart one unfinished.
   */
  carryOnPractice: () => Promise<void>;
};

/** The next step of a reply that did not finish. */
type Pending = { kind: 'reply'; text: string } | { kind: 'turn'; turn: EngineTurn };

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
  resumable: CareChat['resumable'];
};

const INITIAL: State = {
  status: 'loading',
  kind: null,
  member: null,
  checkinId: null,
  messages: [],
  turn: null,
  startLanguage: 'Hinglish',
  error: null,
  busy: false,
  resumable: null,
};

/** What the actions read at the moment they run. State would be a render behind a quick second tap. */
type Live = {
  status: ChatStatus;
  member: Member | null;
  checkinId: string | null;
  startLanguage: Lang;
  finished: boolean;
  pending: Pending | null;
  offer: ResumeOffer | null;
  /** The smart chat hit its daily limit in this check-in, so nothing more is sent from it. */
  resting: boolean;
  /** Which engine runs this check-in. */
  kind: EngineKind | null;
};

const freshLive = (): Live => ({
  status: 'loading',
  member: null,
  checkinId: null,
  startLanguage: 'Hinglish',
  finished: false,
  pending: null,
  offer: null,
  resting: false,
  kind: null,
});

/**
 * Run one check-in for `memberId`. `makeEngine` gives a fresh engine of a kind: a new check-in uses
 * the kind chosen at that moment (the AI only when it is allowed and reachable), and one carried on
 * uses the kind it was begun with.
 */
export function useCareChat(memberId: string, makeEngine: (kind: EngineKind) => CareEngine): CareChat {
  const db = useDb();
  const [state, setState] = useState<State>(INITIAL);

  // The engine of the check-in on the screen; it is set when a check-in is shown.
  const engineRef = useRef<CareEngine | null>(null);
  const makeEngineRef = useRef(makeEngine);
  // A ref, not state: two taps in one frame must see the first already under way.
  const busyRef = useRef(false);
  const keyRef = useRef(0);
  const live = useRef<Live>(freshLive());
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
    (runId: number, session: OpenSession) => {
      engineRef.current = session.engine;
      live.current = {
        ...live.current,
        member: session.member,
        checkinId: session.checkinId,
        startLanguage: session.startLanguage,
        finished: session.turn.result !== undefined,
        // A saved answer whose reply could not be worked out: `retry` picks up from there.
        pending: session.unanswered === undefined ? null : { kind: 'reply', text: session.unanswered },
        offer: null,
        resting: false,
        kind: session.kind,
      };
      setStatus(runId, 'chatting', {
        kind: session.kind,
        member: session.member,
        checkinId: session.checkinId,
        messages: session.messages.map((message) => bubble(message.role, message.text)),
        turn: session.turn,
        startLanguage: session.startLanguage,
        error: session.unanswered === undefined ? null : 'reply',
        resumable: null,
      });
      // Only a chat with nothing said in it yet is new: read out its opening line. A chat that is
      // being carried on is not read out again.
      if (!session.messages.some((message) => message.role === 'user')) {
        announce(runId, session.messages[session.messages.length - 1].text);
      }
    },
    [announce, bubble, setStatus],
  );

  /** One thing at a time: a second call while another is running does nothing and returns `whenBlocked`. */
  const exclusive = useCallback(
    async <T>(task: (runId: number) => Promise<T>, whenBlocked: T): Promise<T> => {
      if (busyRef.current) return whenBlocked;
      busyRef.current = true;
      const runId = run.current.id;
      patch(runId, { busy: true });
      try {
        return await task(runId);
      } finally {
        busyRef.current = false;
        patch(runId, { busy: false });
      }
    },
    [patch],
  );

  const open = useCallback(
    async (runId: number) => {
      live.current = freshLive();
      patch(runId, INITIAL);
      try {
        const opening = await openCheckin(db, memberId, makeEngineRef.current, await chooseEngineKind(db), () =>
          currentWeather(db),
        );
        if (opening.kind === 'missing') return setStatus(runId, 'missing');
        if (opening.kind === 'ready') return show(runId, opening.session);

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
    [db, memberId, patch, setStatus, show],
  );

  useEffect(() => {
    const mine = { id: run.current.id + 1, alive: true };
    run.current = mine;
    busyRef.current = false;
    void open(mine.id);
    return () => {
      mine.alive = false;
    };
  }, [open]);

  /** Work out the reply to `step`, save it, and show it. A failure is remembered so `retry` can resume it. */
  const advance = useCallback(
    async (runId: number, step: Pending) => {
      const checkinId = live.current.checkinId;
      const engine = engineRef.current;
      if (checkinId === null || engine === null) return;

      let turn: EngineTurn;
      if (step.kind === 'reply') {
        try {
          turn = await engine.reply(step.text);
        } catch (error) {
          if (isAiLimitError(error)) {
            // The answer stays saved in this check-in, unanswered, for another day.
            live.current.resting = true;
            live.current.pending = null;
            await restAiToday(db).catch(() => undefined);
            patch(runId, { error: 'limit' });
            return;
          }
          live.current.pending = step;
          patch(runId, { error: 'reply' });
          return;
        }
      } else {
        turn = step.turn;
      }

      try {
        // Not saved when another reply to this answer is already stored (a slow reply that landed
        // after the person came back): the chat shows what is stored, not this one.
        if (!(await persistReply(db, checkinId, turn))) {
          live.current.pending = null;
          return;
        }
      } catch {
        live.current.pending = { kind: 'turn', turn };
        patch(runId, { error: 'reply' });
        return;
      }

      live.current.pending = null;
      live.current.finished = turn.result !== undefined;
      patch(runId, (current) => ({
        messages: [...current.messages, bubble('assistant', turn.message)],
        turn,
        error: null,
      }));
      announce(runId, turn.message);
    },
    [announce, bubble, db, patch],
  );

  const send = useCallback(
    (raw: string) =>
      exclusive(async (runId) => {
        const text = raw.trim();
        const { member, status, checkinId, finished, pending, resting } = live.current;
        // After the limit only an emergency is taken here: the engine turns it red on the phone,
        // without sending it anywhere. Anything else waits for the practice chat.
        if (text === '' || status !== 'chatting' || checkinId === null || finished || pending !== null) return false;
        // The age matters: a baby who takes no milk is an emergency.
        if (resting && !hasUrgentWords(text, member ?? {})) return false;

        patch(runId, { error: null });
        try {
          await addMessage(db, checkinId, { role: 'user', text });
        } catch {
          patch(runId, { error: 'save' });
          return false;
        }
        patch(runId, (current) => ({ messages: [...current.messages, bubble('user', text)] }));

        await advance(runId, { kind: 'reply', text });
        return true;
      }, false),
    [advance, bubble, db, exclusive, patch],
  );

  const retry = useCallback(
    () =>
      exclusive(async (runId) => {
        const { status, pending } = live.current;
        if (status === 'failed') return open(runId);
        if (status !== 'chatting' || pending === null) return;
        patch(runId, { error: null });
        await advance(runId, pending);
      }, undefined),
    [advance, exclusive, open, patch],
  );

  const continueLast = useCallback(
    () =>
      exclusive(async (runId) => {
        const { offer } = live.current;
        if (live.current.status !== 'resume' || offer === null) return;
        try {
          // A smart check-in is carried on only while the smart chat is still chosen; if that was
          // withdrawn since the offer, nothing of it is sent and the chat opens afresh instead.
          if (kindOf(offer.checkin) === 'ai' && (await chooseEngineKind(db)) !== 'ai') return await open(runId);
          // Otherwise the check-in's own kind decides which engine carries it on.
          show(runId, await resumeCheckin(db, offer, makeEngineRef.current(kindOf(offer.checkin))));
        } catch {
          setStatus(runId, 'failed');
        }
      }, undefined),
    [db, exclusive, open, setStatus, show],
  );

  const startFresh = useCallback(
    () =>
      exclusive(async (runId) => {
        const { offer } = live.current;
        if (live.current.status !== 'resume' || offer === null) return;
        try {
          const kind = await chooseEngineKind(db);
          show(
            runId,
            await beginCheckin(
              db,
              offer.member,
              makeEngineRef.current(kind),
              kind,
              offer.startLanguage,
              await currentWeather(db),
            ),
          );
        } catch {
          setStatus(runId, 'failed');
        }
      }, undefined),
    [db, exclusive, setStatus, show],
  );

  const startNew = useCallback(
    () =>
      exclusive(async (runId) => {
        const { member } = live.current;
        if (member === null) return;
        try {
          // The language and the engine choice may have changed since this chat opened.
          const startLanguage = await readStartLanguage(db);
          const kind = await chooseEngineKind(db);
          show(
            runId,
            await beginCheckin(db, member, makeEngineRef.current(kind), kind, startLanguage, await currentWeather(db)),
          );
        } catch {
          setStatus(runId, 'failed');
        }
      }, undefined),
    [db, exclusive, setStatus, show],
  );

  const carryOnPractice = useCallback(
    () =>
      exclusive(async (runId) => {
        const { member, resting, kind, pending } = live.current;
        // At the daily limit, or when a smart chat could not reply: never from a practice chat.
        const replyFailed = kind === 'ai' && pending?.kind === 'reply';
        if (member === null || (!resting && !replyFailed)) return;
        try {
          const startLanguage = await readStartLanguage(db);
          show(
            runId,
            await beginCheckin(db, member, makeEngineRef.current('practice'), 'practice', startLanguage, await currentWeather(db)),
          );
        } catch {
          setStatus(runId, 'failed');
        }
      }, undefined),
    [db, exclusive, setStatus, show],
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

  return {
    status: state.status,
    member: state.member,
    lang,
    messages: state.messages,
    kind: state.kind,
    options: turn !== null && turn.result === undefined && !waitingForRetry && !state.busy ? turn.options : [],
    answered: turn?.answered ?? 0,
    expected: turn?.expected ?? 0,
    result: turn?.result,
    checkinId: state.checkinId,
    busy: state.busy,
    error: state.error,
    resumable: state.resumable,
    send,
    retry,
    continueLast,
    startFresh,
    startNew,
    carryOnPractice,
  };
}
