// useCareChat: the state and saving behind the care chat. It runs against a fake engine, so what
// it says and when it ends are set by the test, and a real in-memory database, so "saved" means
// the rows are really there. The screen on top of it is tested in tests/screens/careChat.test.tsx.

import { createElement, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';

import { AiEngine } from '../../src/ai/AiEngine';
import { AiLimitError } from '../../src/ai/careChatClient';
import { getSupabase, readCachedUserId } from '../../src/auth/supabase';
import { localDay, type EngineKind } from '../../src/chat/engineChoice';
import { persistReply, persistTurn } from '../../src/chat/careSession';
import { Composer } from '../../src/chat/Composer';
import { ANSWER_GUARD_MS, WEATHER_OPEN_MS, useCareChat } from '../../src/chat/useCareChat';
import {
  addMessage,
  finishCheckin,
  getCheckin,
  messagesFor,
  setComplaint,
  startCheckin,
  unfinishedFor,
} from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { LanguageProvider } from '../../src/i18n';
import { saveMember } from '../../src/db/members';
import { getSetting, setSetting } from '../../src/db/settings';
import { questionBanks } from '../../src/domain/questions';
import type { CareEngine, EngineTurn } from '../../src/engine/CareEngine';
import type { ChatRequest, ModelTurn } from '../../supabase/functions/_shared/careChat';
import { PracticeEngine } from '../../src/engine/PracticeEngine';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { currentWeather, type Weather } from '../../src/weather/weather';
import { member, suggestion } from '../db/fixtures';
import { closeDb, freshDb } from '../screens/currentDb';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
// The native module behind randomUUID does not exist under Jest, so Node's stands in.
jest.mock('expo-crypto', () => ({
  randomUUID: () => (jest.requireActual('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

// Whether anyone is signed in decides if the AI may be used; each test says who is.
jest.mock('../../src/auth/supabase', () => ({ getSupabase: jest.fn(), readCachedUserId: jest.fn() }));
const supabase = jest.mocked(getSupabase);
const cachedUser = jest.mocked(readCachedUserId);

// The real lookup needs the phone's location and the network; each test says what it finds.
jest.mock('../../src/weather/weather', () => ({ currentWeather: jest.fn() }));
const lookup = jest.mocked(currentWeather);
const HOT: Weather = { tempC: 41, feelsLikeC: 44, humidity: 30, at: '2026-10-29T06:30:00.000Z' };

let db: OpenDb;

const papa = member({ id: 'papa', name: 'Papa', age: 62 });

const opening: EngineTurn = { message: 'What is troubling Papa?', options: [], answered: 0, expected: 2 };
const firstQuestion: EngineTurn = {
  message: 'How bad is it?',
  options: ['Mild', 'Severe'],
  answered: 0,
  expected: 2,
  complaint: 'stomach ache',
};
const secondQuestion: EngineTurn = { message: 'Getting worse?', options: ['Yes', 'No'], answered: 1, expected: 2 };
const closing: EngineTurn = {
  message: 'Thank you.',
  options: [],
  answered: 2,
  expected: 2,
  result: suggestion('yellow', { practice: true, heading: 'Keep an eye on it' }),
};

/** An engine that says what the test queued, one turn per reply, and remembers what it was asked. */
function fakeEngine(...turns: EngineTurn[]) {
  const queue = [...turns];
  const engine = {
    start: jest.fn(async () => opening),
    reply: jest.fn(async (_text: string): Promise<EngineTurn> => {
      const next = queue.shift();
      if (!next) throw new Error('the fake engine has nothing left to say');
      return next;
    }),
  };
  return engine satisfies CareEngine;
}

type Engine = ReturnType<typeof fakeEngine>;

/**
 * Open the chat. The first engine runs the check-in; any `later` ones are what the next
 * `makeEngine` calls (a fresh start, a new check-in) hand out, then plain fakes. `makeEngine` is
 * returned so a test can see which kind was asked for.
 */
async function openChatFor(memberId: string, engine: CareEngine, ...later: CareEngine[]) {
  const queue = [engine, ...later];
  const makeEngine = jest.fn((_kind: EngineKind): CareEngine => queue.shift() ?? fakeEngine());
  const hook = await renderHook(() => useCareChat(memberId, makeEngine));
  await waitFor(() => expect(hook.result.current.status).not.toBe('loading'));
  return { ...hook, makeEngine };
}

const openChat = (engine: CareEngine, ...later: CareEngine[]) => openChatFor('papa', engine, ...later);

/** Allow the smart chat and sign someone in, so a new check-in uses the AI. */
async function allowAi() {
  await setSetting(db, 'aiChat', 'on');
  supabase.mockReturnValue({} as ReturnType<typeof getSupabase>);
  cachedUser.mockResolvedValue('user-1');
}

async function savedTexts(checkinId: string | null) {
  expect(checkinId).not.toBeNull();
  return (await messagesFor(db, checkinId as string)).map((m) => [m.role, m.text]);
}

/** Every check-in row, also one with nothing said in it, which the lists leave out. */
const allCheckins = () => db.all<{ id: string }>('SELECT id FROM checkins');

/** The person's words are saved, and then saving the reply to them fails, once. */
function failReplySave() {
  const real = db.tx.bind(db);
  jest.spyOn(db, 'tx').mockImplementationOnce(real).mockRejectedValueOnce(new Error('disk full'));
}

/** A check-in left open part-way: the opening, then each [user, assistant] pair. */
async function leaveOpen(id: string, pairs: [string, string][], tail: 'assistant' | 'user' = 'assistant') {
  await startCheckin(db, 'papa', true, { newId: () => id, now: () => new Date().toISOString() });
  await addMessage(db, id, { role: 'assistant', text: opening.message });
  for (const [index, [user, assistant]] of pairs.entries()) {
    await addMessage(db, id, { role: 'user', text: user });
    if (tail === 'assistant' || index < pairs.length - 1) {
      await addMessage(db, id, { role: 'assistant', text: assistant });
    }
  }
}

beforeEach(async () => {
  db = await freshDb();
  await saveMember(db, papa);
});

beforeEach(() => {
  lookup.mockReset().mockResolvedValue(null);
  supabase.mockReset().mockReturnValue(null);
  cachedUser.mockReset().mockResolvedValue(null);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('opening a check-in', () => {
  it('starts a practice check-in and saves the opening line before showing it', async () => {
    const engine = fakeEngine();
    const { result } = await openChat(engine);

    expect(result.current.status).toBe('chatting');
    expect(result.current.member?.name).toBe('Papa');
    expect(result.current.messages.map((m) => [m.role, m.text])).toEqual([['assistant', opening.message]]);
    expect(await savedTexts(result.current.checkinId)).toEqual([['assistant', opening.message]]);

    const checkin = await getCheckin(db, result.current.checkinId as string);
    expect(checkin).toMatchObject({ memberId: 'papa', practice: true, endedAt: null, light: null });
  });

  it('shows the progress the engine reports', async () => {
    const { result } = await openChat(fakeEngine());

    expect(result.current).toMatchObject({ answered: 0, expected: 2, options: [], busy: false, error: null });
    expect(result.current.result).toBeUndefined();
  });

  it('starts the engine with the person, the start language, the clock and their last finished check-in', async () => {
    await setSetting(db, 'language', 'English');
    await startCheckin(db, 'papa', true, { newId: () => 'old', now: () => '2026-10-01T09:00:00.000Z' });
    await setComplaint(db, 'old', 'a cough');
    await finishCheckin(db, 'old', suggestion('green'), { newId: () => 'x', now: () => '2026-10-01T10:00:00.000Z' });
    const engine = fakeEngine();

    await openChat(engine);

    expect(engine.start).toHaveBeenCalledTimes(1);
    const ctx = (engine.start.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(ctx).toMatchObject({
      member: { id: 'papa' },
      lang: 'English',
      lastCheckin: { endedAt: '2026-10-01T10:00:00.000Z', light: 'green', complaint: 'a cough' },
    });
    expect(ctx.now).toBeInstanceOf(Date);
  });

  it.each([
    ['none has been saved', null, 'Hindi', 'Hindi'],
    ['the saved one is not one we know', 'Klingon', 'Hinglish', 'Hinglish'],
    ['another is saved for the account', 'English', 'Hindi', 'English'],
  ] as const)("starts in the app's language unless the account has one: %s", async (_when, saved, app, expected) => {
    if (saved !== null) await setSetting(db, 'language', saved);
    const engine = fakeEngine();
    const { result } = await renderHook(() => useCareChat('papa', () => engine), {
      wrapper: ({ children }: { children: ReactNode }) => createElement(LanguageProvider, { initialLang: app, children }),
    });
    await waitFor(() => expect(result.current.status).toBe('chatting'));

    expect(result.current.lang).toBe(expected);
    expect((engine.start.mock.calls[0] as unknown[])[0]).toMatchObject({ lang: expected });
  });

  it('says the person cannot be found for an id that is not in the family, and saves nothing', async () => {
    const engine = fakeEngine();
    const { result } = await openChatFor('nobody', engine);

    expect(result.current.status).toBe('missing');
    expect(engine.start).not.toHaveBeenCalled();
    expect(await allCheckins()).toEqual([]);
  });

  it('fails plainly when the engine cannot start, and tries again on request', async () => {
    const engine = fakeEngine();
    engine.start.mockRejectedValueOnce(new Error('engine exploded'));
    const { result } = await openChat(engine);

    expect(result.current.status).toBe('failed');
    expect(await allCheckins()).toEqual([]);

    await act(async () => {
      await result.current.retry();
    });

    expect(result.current.status).toBe('chatting');
    expect(await allCheckins()).toHaveLength(1);
  });
});

describe('language', () => {
  it('follows the latest thing the person wrote', async () => {
    await setSetting(db, 'language', 'English');
    const { result } = await openChat(fakeEngine(firstQuestion, secondQuestion));
    expect(result.current.lang).toBe('English');

    await act(async () => {
      await result.current.send('mujhe pet mein dard hai');
    });

    expect(result.current.lang).toBe('Hinglish');
  });
});

describe('sending', () => {
  it('saves the person\'s message and the reply, in order, and shows both', async () => {
    const engine = fakeEngine(firstQuestion);
    const { result } = await openChat(engine);

    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.send('  stomach ache  ');
    });

    expect(accepted).toBe(true);
    expect(engine.reply).toHaveBeenCalledWith('stomach ache');
    const expected = [
      ['assistant', opening.message],
      ['user', 'stomach ache'],
      ['assistant', firstQuestion.message],
    ];
    expect(result.current.messages.map((m) => [m.role, m.text])).toEqual(expected);
    expect(await savedTexts(result.current.checkinId)).toEqual(expected);
    expect(result.current.options).toEqual(['Mild', 'Severe']);
    expect(result.current).toMatchObject({ answered: 0, expected: 2, busy: false, error: null });
  });

  it('saves the options with the question', async () => {
    const { result } = await openChat(fakeEngine(firstQuestion));

    await act(async () => {
      await result.current.send('stomach ache');
    });

    const saved = await messagesFor(db, result.current.checkinId as string);
    expect(saved[2].options).toEqual(['Mild', 'Severe']);
  });

  it('keeps the complaint once, on the turn that returns it', async () => {
    const { result } = await openChat(fakeEngine(firstQuestion, secondQuestion));
    const checkinId = result.current.checkinId as string;

    await act(async () => {
      await result.current.send('stomach ache');
    });
    expect((await getCheckin(db, checkinId))?.complaint).toBe('stomach ache');

    await act(async () => {
      await result.current.send('Mild');
    });
    expect((await getCheckin(db, checkinId))?.complaint).toBe('stomach ache');
    expect(result.current.answered).toBe(1);
  });

  it('writes the complaint only once while the conversation goes on', async () => {
    const checkins = jest.requireActual('../../src/db/checkins') as typeof import('../../src/db/checkins');
    const spy = jest.spyOn(checkins, 'setComplaint');
    const { result } = await openChat(fakeEngine(firstQuestion, secondQuestion, closing));

    for (const text of ['stomach ache', 'Mild', 'No']) {
      await act(async () => {
        await result.current.send(text);
      });
    }

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it.each(['', '   ', '\n'])('ignores a blank message (%j)', async (blank) => {
    const engine = fakeEngine(firstQuestion);
    const { result } = await openChat(engine);

    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.send(blank);
    });

    expect(accepted).toBe(false);
    expect(engine.reply).not.toHaveBeenCalled();
    expect(result.current.messages).toHaveLength(1);
  });

  it('sends a double tap once: the guard is a ref, so it holds before any re-render', async () => {
    const engine = fakeEngine(firstQuestion, secondQuestion);
    const { result } = await openChat(engine);

    let outcomes: boolean[] = [];
    await act(async () => {
      outcomes = await Promise.all([result.current.send('stomach ache'), result.current.send('stomach ache')]);
    });

    expect(outcomes).toEqual([true, false]);
    expect(engine.reply).toHaveBeenCalledTimes(1);
    const users = (await savedTexts(result.current.checkinId)).filter(([role]) => role === 'user');
    expect(users).toEqual([['user', 'stomach ache']]);
    expect(result.current.messages.filter((m) => m.role === 'user')).toHaveLength(1);
  });

  it('is busy while a message is being handled, and free again afterwards', async () => {
    let release: (turn: EngineTurn) => void = () => undefined;
    const engine = fakeEngine();
    engine.reply.mockImplementationOnce(() => new Promise<EngineTurn>((resolve) => (release = resolve)));
    const { result } = await openChat(engine);

    let pending: Promise<boolean> = Promise.resolve(false);
    await act(async () => {
      pending = result.current.send('stomach ache');
    });
    await waitFor(() => expect(result.current.busy).toBe(true));

    await act(async () => {
      release(firstQuestion);
      await pending;
    });
    expect(result.current.busy).toBe(false);
  });
});

describe('the answer buttons while an answer is being sent', () => {
  it('takes the options of the last question away until the reply is in', async () => {
    const engine = fakeEngine(firstQuestion);
    const { result } = await openChat(engine);
    await act(async () => {
      await result.current.send('stomach ache');
    });
    expect(result.current.options).toEqual(['Mild', 'Severe']);

    let release: (turn: EngineTurn) => void = () => undefined;
    engine.reply.mockImplementationOnce(() => new Promise<EngineTurn>((resolve) => (release = resolve)));
    let pending: Promise<boolean> = Promise.resolve(false);
    await act(async () => {
      pending = result.current.send('Mild');
    });

    await waitFor(() => expect(result.current.busy).toBe(true));
    expect(result.current.options).toEqual([]);
    expect(result.current.messages.map((m) => m.text)).toContain('Mild');

    await act(async () => {
      release(secondQuestion);
      await pending;
    });
    expect(result.current.busy).toBe(false);
    expect(result.current.options).toEqual(['Yes', 'No']);
  });

  it('brings the same options back when the answer could not be saved', async () => {
    const engine = fakeEngine(firstQuestion);
    const { result } = await openChat(engine);
    await act(async () => {
      await result.current.send('stomach ache');
    });
    const real = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation(async (sql, args) => {
      if (/INSERT INTO messages/.test(sql)) throw new Error('disk full');
      return real(sql, args);
    });

    await act(async () => {
      await result.current.send('Mild');
    });

    expect(result.current.error).toBe('save');
    expect(result.current.options).toEqual(['Mild', 'Severe']);
  });
});

describe('announcing new assistant turns to a screen reader', () => {
  let announce: jest.SpyInstance;

  beforeEach(() => {
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    // React Native's own mock is already a jest.fn, which spyOn hands back with the calls of earlier tests.
    announce.mockClear();
  });

  const announced = () => announce.mock.calls.map((call) => call[0]);

  it('reads out the opening line of a fresh chat, once', async () => {
    await openChat(fakeEngine());

    expect(announced()).toEqual([opening.message]);
  });

  it('reads out each reply as it arrives, and never what the person said', async () => {
    const { result } = await openChat(fakeEngine(firstQuestion, secondQuestion, closing));

    for (const text of ['stomach ache', 'Mild', 'No']) {
      await act(async () => {
        await result.current.send(text);
      });
    }

    expect(announced()).toEqual([opening.message, firstQuestion.message, secondQuestion.message, closing.message]);
  });

  it('says nothing for a message that is not sent', async () => {
    const { result } = await openChat(fakeEngine(firstQuestion));
    announce.mockClear();

    await act(async () => {
      await result.current.send('   ');
    });

    expect(announce).not.toHaveBeenCalled();
  });

  it('says nothing for an answer that could not be saved', async () => {
    const { result } = await openChat(fakeEngine(firstQuestion));
    announce.mockClear();
    const real = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation(async (sql, args) => {
      if (/INSERT INTO messages/.test(sql)) throw new Error('disk full');
      return real(sql, args);
    });

    await act(async () => {
      await result.current.send('stomach ache');
    });

    expect(announce).not.toHaveBeenCalled();
  });

  it('reads a reply out only once it is saved, and then only once', async () => {
    const { result } = await openChat(fakeEngine(firstQuestion));
    announce.mockClear();
    failReplySave();

    await act(async () => {
      await result.current.send('stomach ache');
    });
    expect(result.current.error).toBe('reply');
    expect(announce).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.retry();
    });
    expect(announced()).toEqual([firstQuestion.message]);
  });

  it('reads a reply out once when the engine failed first and the retry worked', async () => {
    const engine = fakeEngine(firstQuestion);
    engine.reply.mockRejectedValueOnce(new Error('network down'));
    const { result } = await openChat(engine);
    announce.mockClear();

    await act(async () => {
      await result.current.send('stomach ache');
    });
    expect(announce).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.retry();
    });
    expect(announced()).toEqual([firstQuestion.message]);
  });

  it('says nothing when the person has gone and the reply arrives later', async () => {
    let release: (turn: EngineTurn) => void = () => undefined;
    const engine = fakeEngine();
    engine.reply.mockImplementationOnce(() => new Promise<EngineTurn>((resolve) => (release = resolve)));
    const { result, unmount } = await openChat(engine);
    announce.mockClear();
    let pending: Promise<boolean> = Promise.resolve(false);
    await act(async () => {
      pending = result.current.send('stomach ache');
    });
    await unmount();

    await act(async () => {
      release(firstQuestion);
      await pending;
    });

    expect(announce).not.toHaveBeenCalled();
  });

  it('reads out the opening of the next check-in', async () => {
    const { result } = await openChat(fakeEngine(firstQuestion, secondQuestion, closing));
    for (const text of ['stomach ache', 'Mild', 'No']) {
      await act(async () => {
        await result.current.send(text);
      });
    }
    announce.mockClear();

    await act(async () => {
      await result.current.startNew();
    });

    expect(announced()).toEqual([opening.message]);
  });

  it('says nothing while it is only asking whether to continue', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);

    await openChat(fakeEngine());

    expect(announce).not.toHaveBeenCalled();
  });

  it('does not read out the stored messages when the person continues', async () => {
    await leaveOpen('left-open', [
      ['stomach ache', firstQuestion.message],
      ['Mild', secondQuestion.message],
    ]);
    const { result } = await openChat(fakeEngine(firstQuestion, secondQuestion));

    await act(async () => {
      await result.current.continueLast();
    });

    expect(result.current.status).toBe('chatting');
    expect(announce).not.toHaveBeenCalled();
  });

  it('reads out a reply that comes after continuing', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    const { result } = await openChat(fakeEngine(firstQuestion, secondQuestion));
    await act(async () => {
      await result.current.continueLast();
    });

    await act(async () => {
      await result.current.send('Mild');
    });

    expect(announced()).toEqual([secondQuestion.message]);
  });

  it('reads out the opening when the person starts fresh', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    const { result } = await openChat(fakeEngine());

    await act(async () => {
      await result.current.startFresh();
    });

    expect(announced()).toEqual([opening.message]);
  });

  it('reads out the opening of an empty check-in that is carried on', async () => {
    await leaveOpen('barely-started', []);

    await openChat(fakeEngine());

    expect(announced()).toEqual([opening.message]);
  });
});

describe('a reply that lands after another reply was saved', () => {
  it('is not saved again, and the check-in is not finished twice', async () => {
    let release: (turn: EngineTurn) => void = () => undefined;
    const engine = {
      start: jest.fn(async () => opening),
      reply: jest.fn((_text: string) => new Promise<EngineTurn>((resolve) => (release = resolve))),
    } satisfies CareEngine;
    const { result } = await openChat(engine);
    const id = result.current.checkinId as string;

    let sent: Promise<boolean> = Promise.resolve(false);
    await act(async () => {
      sent = result.current.send('stomach ache');
      await waitFor(() => expect(engine.reply).toHaveBeenCalled());
    });
    // The same answer was picked up again elsewhere and its reply (the end of the check-in) was saved first.
    await persistTurn(db, id, closing);

    await act(async () => {
      release(secondQuestion);
      await sent;
    });

    expect(await savedTexts(id)).toEqual([
      ['assistant', opening.message],
      ['user', 'stomach ache'],
      ['assistant', closing.message],
    ]);
    expect(result.current.error).toBeNull();
    expect((await getCheckin(db, id))?.endedAt).not.toBeNull();
  });
});

describe('the result', () => {
  async function reachResult(...later: CareEngine[]) {
    const engine = fakeEngine(firstQuestion, secondQuestion, closing);
    const hook = await openChat(engine, ...later);
    for (const text of ['stomach ache', 'Mild', 'No']) {
      await act(async () => {
        await hook.result.current.send(text);
      });
    }
    return { engine, ...hook };
  }

  it('finishes the check-in once, with the result, and shows it', async () => {
    const checkins = jest.requireActual('../../src/db/checkins') as typeof import('../../src/db/checkins');
    const spy = jest.spyOn(checkins, 'finishCheckin');
    const { result } = await reachResult();

    expect(spy).toHaveBeenCalledTimes(1);
    expect(result.current.result).toEqual(closing.result);
    expect(result.current.options).toEqual([]);
    const checkin = await getCheckin(db, result.current.checkinId as string);
    expect(checkin).toMatchObject({ light: 'yellow', triageSuggestion: closing.result, practice: true });
    expect(checkin?.endedAt).not.toBeNull();
    expect(await unfinishedFor(db, 'papa')).toBeNull();
  });

  it('saves the closing line as the last message', async () => {
    const { result } = await reachResult();

    const texts = await savedTexts(result.current.checkinId);
    expect(texts[texts.length - 1]).toEqual(['assistant', closing.message]);
  });

  it('ignores every send afterwards', async () => {
    const { result, engine } = await reachResult();
    const before = engine.reply.mock.calls.length;
    const messages = result.current.messages.length;

    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.send('one more thing');
    });

    expect(accepted).toBe(false);
    expect(engine.reply).toHaveBeenCalledTimes(before);
    expect(result.current.messages).toHaveLength(messages);
    expect(await savedTexts(result.current.checkinId)).toHaveLength(messages);
  });

  it('finishes straight away when the very first reply is an emergency, with the complaint kept', async () => {
    const urgent: EngineTurn = {
      message: 'Please get help now.',
      options: [],
      answered: 0,
      expected: 2,
      complaint: 'cannot breathe',
      result: suggestion('red', { practice: true }),
    };
    const { result } = await openChat(fakeEngine(urgent));

    await act(async () => {
      await result.current.send('cannot breathe');
    });

    const checkin = await getCheckin(db, result.current.checkinId as string);
    expect(checkin).toMatchObject({ complaint: 'cannot breathe', light: 'red' });
    expect(result.current.result?.light).toBe('red');
  });

  it('starts a new check-in with a fresh engine and leaves the finished one as it was', async () => {
    const fresh = fakeEngine(firstQuestion);
    const { result } = await reachResult(fresh);
    const finishedId = result.current.checkinId as string;

    await act(async () => {
      await result.current.startNew();
    });

    expect(fresh.start).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('chatting');
    expect(result.current.checkinId).not.toBe(finishedId);
    expect(result.current.result).toBeUndefined();
    expect(result.current.messages.map((m) => [m.role, m.text])).toEqual([['assistant', opening.message]]);
    expect(result.current).toMatchObject({ answered: 0, error: null });
    expect((await getCheckin(db, finishedId))?.light).toBe('yellow');
    expect(await allCheckins()).toHaveLength(2);

    await act(async () => {
      await result.current.send('headache');
    });
    expect(fresh.reply).toHaveBeenCalledWith('headache');
  });

  it('passes the check-in just finished to the next opening', async () => {
    const fresh = fakeEngine();
    const { result } = await reachResult(fresh);

    await act(async () => {
      await result.current.startNew();
    });

    expect((fresh.start.mock.calls[0] as unknown[])[0]).toMatchObject({
      lastCheckin: { light: 'yellow', complaint: 'stomach ache' },
    });
  });

  it('does not start two check-ins from a double tap on "Start a new check-in"', async () => {
    const { result } = await reachResult();

    await act(async () => {
      await Promise.all([result.current.startNew(), result.current.startNew()]);
    });

    expect(await allCheckins()).toHaveLength(2);
  });
});

describe('when saving or the engine goes wrong', () => {
  it('keeps the answer out of the chat and says so when it cannot be saved', async () => {
    const engine = fakeEngine(firstQuestion);
    const { result } = await openChat(engine);
    const real = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation(async (sql, args) => {
      if (/INSERT INTO messages/.test(sql)) throw new Error('disk full');
      return real(sql, args);
    });

    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.send('stomach ache');
    });

    expect(accepted).toBe(false);
    expect(result.current.error).toBe('save');
    expect(result.current.busy).toBe(false);
    expect(engine.reply).not.toHaveBeenCalled();
    expect(result.current.messages).toHaveLength(1);

    // The same words go through once saving works again.
    jest.restoreAllMocks();
    await act(async () => {
      accepted = await result.current.send('stomach ache');
    });
    expect(accepted).toBe(true);
    expect(result.current.error).toBeNull();
    expect(result.current.messages.map((m) => m.text)).toEqual([
      opening.message,
      'stomach ache',
      firstQuestion.message,
    ]);
  });

  it('keeps what was said and offers to try again when the engine fails, without saving it twice', async () => {
    const engine = fakeEngine(firstQuestion);
    engine.reply.mockRejectedValueOnce(new Error('network down'));
    const { result } = await openChat(engine);

    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.send('stomach ache');
    });

    // Their words are saved and shown; only the reply is missing.
    expect(accepted).toBe(true);
    expect(result.current.error).toBe('reply');
    expect(result.current.messages.map((m) => [m.role, m.text])).toEqual([
      ['assistant', opening.message],
      ['user', 'stomach ache'],
    ]);

    await act(async () => {
      await result.current.retry();
    });

    expect(engine.reply).toHaveBeenCalledTimes(2);
    expect(engine.reply).toHaveBeenLastCalledWith('stomach ache');
    expect(result.current.error).toBeNull();
    expect(await savedTexts(result.current.checkinId)).toEqual([
      ['assistant', opening.message],
      ['user', 'stomach ache'],
      ['assistant', firstQuestion.message],
    ]);
  });

  it('does not take another message while a reply is waiting to be retried', async () => {
    const engine = fakeEngine(firstQuestion);
    engine.reply.mockRejectedValueOnce(new Error('network down'));
    const { result } = await openChat(engine);
    await act(async () => {
      await result.current.send('stomach ache');
    });

    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.send('hello?');
    });

    expect(accepted).toBe(false);
    expect(engine.reply).toHaveBeenCalledTimes(1);
  });

  it('saves a reply that could not be saved the first time without asking the engine again', async () => {
    const engine = fakeEngine(firstQuestion);
    const { result } = await openChat(engine);
    failReplySave();

    await act(async () => {
      await result.current.send('stomach ache');
    });
    expect(result.current.error).toBe('reply');
    expect(result.current.messages.map((m) => m.role)).toEqual(['assistant', 'user']);

    await act(async () => {
      await result.current.retry();
    });

    expect(engine.reply).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
    expect(result.current.messages.map((m) => m.text)).toEqual([
      opening.message,
      'stomach ache',
      firstQuestion.message,
    ]);
    expect((await getCheckin(db, result.current.checkinId as string))?.complaint).toBe('stomach ache');
  });

  it('does not finish the check-in when its result could not be saved, and finishes it on retry', async () => {
    const engine = fakeEngine(closing);
    const { result } = await openChat(engine);
    failReplySave();

    await act(async () => {
      await result.current.send('Mild');
    });
    expect(result.current.result).toBeUndefined();
    expect((await getCheckin(db, result.current.checkinId as string))?.endedAt).toBeNull();

    await act(async () => {
      await result.current.retry();
    });
    expect(result.current.result).toEqual(closing.result);
    expect((await getCheckin(db, result.current.checkinId as string))?.light).toBe('yellow');
  });
});

describe('coming back to an unfinished check-in', () => {
  it('asks first when there is one with something said in it, and starts nothing yet', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    await setComplaint(db, 'left-open', 'stomach ache');
    const engine = fakeEngine();

    const { result } = await openChat(engine);

    expect(result.current.status).toBe('resume');
    expect(result.current.resumable).toMatchObject({ complaint: 'stomach ache' });
    expect(await allCheckins()).toHaveLength(1);
    expect(engine.reply).not.toHaveBeenCalled();
  });

  it('carries on from the same words when asked to continue, saving nothing twice', async () => {
    await leaveOpen('left-open', [
      ['stomach ache', firstQuestion.message],
      ['Mild', secondQuestion.message],
    ]);
    const before = await savedTexts('left-open');
    const engine: Engine = fakeEngine(firstQuestion, secondQuestion);
    const { result } = await openChat(engine);

    await act(async () => {
      await result.current.continueLast();
    });

    expect(result.current.status).toBe('chatting');
    expect(result.current.checkinId).toBe('left-open');
    // The stored answers go back through the new engine, in order.
    expect(engine.reply.mock.calls.map((call) => call[0])).toEqual(['stomach ache', 'Mild']);
    expect(result.current.messages.map((m) => [m.role, m.text])).toEqual(before);
    expect(await savedTexts('left-open')).toEqual(before);
    expect(await allCheckins()).toHaveLength(1);
    // And the next turn is the one the engine is now on.
    expect(result.current.options).toEqual(['Yes', 'No']);
    expect(result.current.answered).toBe(1);
  });

  it('carries on and sends new answers to the same engine', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    const engine = fakeEngine(firstQuestion, secondQuestion);
    const { result } = await openChat(engine);
    await act(async () => {
      await result.current.continueLast();
    });

    await act(async () => {
      await result.current.send('Mild');
    });

    expect(engine.reply).toHaveBeenLastCalledWith('Mild');
    expect(await savedTexts('left-open')).toEqual([
      ['assistant', opening.message],
      ['user', 'stomach ache'],
      ['assistant', firstQuestion.message],
      ['user', 'Mild'],
      ['assistant', secondQuestion.message],
    ]);
  });

  it('saves the reply that was missing if the app closed right after the last answer was saved', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]], 'user');
    expect((await savedTexts('left-open')).map(([role]) => role)).toEqual(['assistant', 'user']);
    const engine = fakeEngine(firstQuestion);
    const { result } = await openChat(engine);

    await act(async () => {
      await result.current.continueLast();
    });

    expect(await savedTexts('left-open')).toEqual([
      ['assistant', opening.message],
      ['user', 'stomach ache'],
      ['assistant', firstQuestion.message],
    ]);
    expect(result.current.options).toEqual(['Mild', 'Severe']);
    expect((await getCheckin(db, 'left-open'))?.complaint).toBe('stomach ache');
  });

  it('leaves the old check-in alone and starts a new one when asked to start fresh', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    const engine = fakeEngine();
    const { result } = await openChat(engine);

    await act(async () => {
      await result.current.startFresh();
    });

    expect(result.current.status).toBe('chatting');
    expect(result.current.checkinId).not.toBe('left-open');
    expect(engine.reply).not.toHaveBeenCalled();
    expect(result.current.messages.map((m) => [m.role, m.text])).toEqual([['assistant', opening.message]]);
    const old = await getCheckin(db, 'left-open');
    expect(old).toMatchObject({ endedAt: null, light: null });
    expect(await savedTexts('left-open')).toHaveLength(3);
    expect(await allCheckins()).toHaveLength(2);
  });

  it('does not ask again for the old one once a newer one is open', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    const first = await openChat(fakeEngine());
    await act(async () => {
      await first.result.current.startFresh();
    });
    await first.unmount();

    const { result } = await openChat(fakeEngine());

    // The newest one has nothing said in it yet, so it is replaced by a fresh one, not offered back.
    expect(result.current.status).toBe('chatting');
    expect(await allCheckins()).toHaveLength(2);
  });

  it('replaces an empty check-in quietly, without asking, and does not pile up empty check-ins', async () => {
    await leaveOpen('barely-started', []);
    const engine = fakeEngine(firstQuestion);

    const { result } = await openChat(engine);

    expect(result.current.status).toBe('chatting');
    expect(result.current.checkinId).not.toBe('barely-started');
    expect(await allCheckins()).toHaveLength(1);
    expect(await getCheckin(db, 'barely-started')).toBeNull();
    expect(await savedTexts(result.current.checkinId as string)).toEqual([['assistant', opening.message]]);

    await act(async () => {
      await result.current.send('stomach ache');
    });
    expect(engine.reply).toHaveBeenCalledWith('stomach ache');
  });

  it('dates the replacement of an empty check-in from now, not from when it was first opened', async () => {
    await startCheckin(db, 'papa', true, { newId: () => 'old-empty', now: () => '2026-01-01T09:00:00.000Z' });
    await addMessage(db, 'old-empty', { role: 'assistant', text: opening.message });
    const before = Date.now();

    const { result } = await openChat(fakeEngine());

    expect(result.current.checkinId).not.toBe('old-empty');
    const checkin = await getCheckin(db, result.current.checkinId as string);
    expect(Date.parse(checkin?.startedAt as string)).toBeGreaterThanOrEqual(before);
    expect(await getCheckin(db, 'old-empty')).toBeNull();
    expect(await allCheckins()).toHaveLength(1);
  });

  it('leaves the date of a check-in with something said in it alone', async () => {
    await startCheckin(db, 'papa', true, { newId: () => 'old-chat', now: () => '2026-01-01T09:00:00.000Z' });
    await addMessage(db, 'old-chat', { role: 'assistant', text: opening.message });
    await addMessage(db, 'old-chat', { role: 'user', text: 'stomach ache' });
    await addMessage(db, 'old-chat', { role: 'assistant', text: firstQuestion.message });
    const { result } = await openChat(fakeEngine(firstQuestion));

    await act(async () => {
      await result.current.continueLast();
    });

    expect((await getCheckin(db, 'old-chat'))?.startedAt).toBe('2026-01-01T09:00:00.000Z');
  });

  it('gives the opening line when an empty check-in was left without one', async () => {
    await startCheckin(db, 'papa', true, { newId: () => 'no-opening', now: () => new Date().toISOString() });

    const { result } = await openChat(fakeEngine());

    expect(result.current.checkinId).not.toBe('no-opening');
    expect(await allCheckins()).toHaveLength(1);
    expect(await savedTexts(result.current.checkinId as string)).toEqual([['assistant', opening.message]]);
  });

  it('offers an unfinished smart-chat check-in back, and carries it on with an engine of its own kind', async () => {
    await allowAi();
    await startCheckin(db, 'papa', false, { newId: () => 'smart', now: () => new Date().toISOString() });
    await addMessage(db, 'smart', { role: 'assistant', text: opening.message });
    await addMessage(db, 'smart', { role: 'user', text: 'stomach ache' });
    await addMessage(db, 'smart', { role: 'assistant', text: firstQuestion.message, options: firstQuestion.options });

    const engine = { ...fakeEngine(), resume: jest.fn(async () => firstQuestion) };
    const { result, makeEngine } = await openChat(engine);
    expect(result.current).toMatchObject({ status: 'resume', kind: 'ai' });
    expect(makeEngine).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.continueLast();
    });

    expect(makeEngine).toHaveBeenCalledTimes(1);
    expect(makeEngine).toHaveBeenCalledWith('ai');
    expect(result.current).toMatchObject({ status: 'chatting', kind: 'ai', checkinId: 'smart', error: null });
    // Carried on from what was stored: no replay, no opening again, nothing saved twice.
    expect(engine.resume).toHaveBeenCalledTimes(1);
    expect(engine.start).not.toHaveBeenCalled();
    expect(engine.reply).not.toHaveBeenCalled();
    expect(result.current.options).toEqual(firstQuestion.options);
    expect(await savedTexts('smart')).toHaveLength(3);
  });

  it('shows the reply error with Retry when the answer left unanswered cannot be answered offline', async () => {
    await allowAi();
    await startCheckin(db, 'papa', false, { newId: () => 'smart', now: () => new Date().toISOString() });
    await addMessage(db, 'smart', { role: 'assistant', text: opening.message });
    await addMessage(db, 'smart', { role: 'user', text: 'stomach ache' });
    const engine = { ...fakeEngine(), resume: jest.fn(async () => opening) };
    engine.reply.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(firstQuestion);
    const { result } = await openChat(engine);

    await act(async () => {
      await result.current.continueLast();
    });

    expect(result.current).toMatchObject({ status: 'chatting', error: 'reply', options: [] });
    expect(result.current.messages.map((m) => [m.role, m.text])).toEqual([
      ['assistant', opening.message],
      ['user', 'stomach ache'],
    ]);
    expect(await savedTexts('smart')).toHaveLength(2);

    await act(async () => {
      await result.current.retry();
    });

    expect(engine.reply).toHaveBeenCalledTimes(2);
    expect(engine.reply).toHaveBeenLastCalledWith('stomach ache');
    expect(result.current).toMatchObject({ error: null, options: firstQuestion.options });
    expect((await savedTexts('smart')).at(-1)).toEqual(['assistant', firstQuestion.message]);
    expect((await getCheckin(db, 'smart'))?.complaint).toBe('stomach ache');
  });

  it('answers a saved answer that had no reply, once, when an engine that can resume carries on', async () => {
    await allowAi();
    await startCheckin(db, 'papa', false, { newId: () => 'smart', now: () => new Date().toISOString() });
    await addMessage(db, 'smart', { role: 'assistant', text: opening.message });
    await addMessage(db, 'smart', { role: 'user', text: 'stomach ache' });
    const engine = { ...fakeEngine(firstQuestion), resume: jest.fn(async () => opening) };
    const { result } = await openChat(engine);

    await act(async () => {
      await result.current.continueLast();
    });

    expect(engine.reply).toHaveBeenCalledTimes(1);
    expect(engine.reply).toHaveBeenCalledWith('stomach ache');
    expect(result.current).toMatchObject({ status: 'chatting', error: null, options: firstQuestion.options });
    expect(await savedTexts('smart')).toEqual([
      ['assistant', opening.message],
      ['user', 'stomach ache'],
      ['assistant', firstQuestion.message],
    ]);
  });

  it('uses the AI for a new check-in only when it is allowed, reachable and someone is signed in', async () => {
    await allowAi();
    const { result, makeEngine } = await openChat(fakeEngine());

    expect(makeEngine).toHaveBeenCalledWith('ai');
    expect(result.current.kind).toBe('ai');
    expect((await getCheckin(db, result.current.checkinId as string))?.practice).toBe(false);
  });

  it.each([
    ['the setting is off', async () => setSetting(db, 'aiChat', 'off')],
    // Signed in and the AI reachable, but the question was never answered: no AI until it is.
    ['it was never answered', async () => { supabase.mockReturnValue({} as ReturnType<typeof getSupabase>); cachedUser.mockResolvedValue('user-1'); }],
    ['nobody is signed in', async () => { await allowAi(); cachedUser.mockResolvedValue(null); }],
    ['the build has no Supabase', async () => { await allowAi(); supabase.mockReturnValue(null); }],
  ])('uses the practice chat for a new check-in when %s', async (_name, arrange) => {
    await arrange();
    const { result, makeEngine } = await openChat(fakeEngine());

    expect(makeEngine).toHaveBeenCalledWith('practice');
    expect(makeEngine).not.toHaveBeenCalledWith('ai');
    expect(result.current.kind).toBe('practice');
    expect((await getCheckin(db, result.current.checkinId as string))?.practice).toBe(true);
  });

  describe('an unfinished smart check-in when the smart chat is no longer chosen', () => {
    /** A smart check-in with an answer that never got its reply, so a wrongful resume would send it. */
    async function leaveSmartWithTrailingAnswer() {
      await startCheckin(db, 'papa', false, { newId: () => 'smart', now: () => new Date().toISOString() });
      await addMessage(db, 'smart', { role: 'assistant', text: opening.message });
      await addMessage(db, 'smart', { role: 'user', text: 'stomach ache' });
    }

    it.each([
      ['switched off', async () => { await allowAi(); await setSetting(db, 'aiChat', 'off'); }],
      ['never answered', async () => { await allowAi(); await db.run("DELETE FROM settings WHERE key = 'aiChat'"); }],
      ['signed out', async () => { await allowAi(); cachedUser.mockResolvedValue(null); }],
      ['without Supabase', async () => { await allowAi(); supabase.mockReturnValue(null); }],
    ])('does not offer or resume it when %s; a practice check-in opens', async (_name, arrange) => {
      await leaveSmartWithTrailingAnswer();
      await arrange();
      const smart = { ...fakeEngine(), resume: jest.fn(async () => opening) };
      const { result, makeEngine } = await openChat(fakeEngine(), smart);

      expect(result.current).toMatchObject({ status: 'chatting', kind: 'practice', error: null });
      expect(result.current.checkinId).not.toBe('smart');
      expect(makeEngine).toHaveBeenCalledTimes(1);
      expect(makeEngine).toHaveBeenCalledWith('practice');
      expect(smart.resume).not.toHaveBeenCalled();
      expect(smart.reply).not.toHaveBeenCalled();
      expect(await getCheckin(db, 'smart')).toMatchObject({ endedAt: null, practice: false });
      expect(await savedTexts('smart')).toHaveLength(2);
    });

    it('opens a practice check-in instead when the choice is withdrawn between the offer and "Continue"', async () => {
      await allowAi();
      await leaveSmartWithTrailingAnswer();
      const smart = { ...fakeEngine(firstQuestion), resume: jest.fn(async () => opening) };
      const { result, makeEngine } = await openChat(smart);
      expect(result.current.status).toBe('resume');
      await setSetting(db, 'aiChat', 'off');

      await act(async () => {
        await result.current.continueLast();
      });

      expect(result.current).toMatchObject({ status: 'chatting', kind: 'practice' });
      expect(result.current.checkinId).not.toBe('smart');
      expect(makeEngine).not.toHaveBeenCalledWith('ai');
      expect(smart.resume).not.toHaveBeenCalled();
      expect(smart.reply).not.toHaveBeenCalled();
      expect(await savedTexts('smart')).toHaveLength(2);
    });
  });

  it('picks the engine again for "Start fresh" and for the next check-in', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    const { result, makeEngine } = await openChat(fakeEngine());
    await allowAi();

    await act(async () => {
      await result.current.startFresh();
    });
    expect(makeEngine).toHaveBeenLastCalledWith('ai');
    expect(result.current.kind).toBe('ai');

    await setSetting(db, 'aiChat', 'off');
    await act(async () => {
      await result.current.startNew();
    });
    expect(makeEngine).toHaveBeenLastCalledWith('practice');
    expect(result.current.kind).toBe('practice');
  });

  it('replays the answers once when "Continue" is tapped twice', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    const engine = fakeEngine(firstQuestion);
    const { result } = await openChat(engine);

    await act(async () => {
      await Promise.all([result.current.continueLast(), result.current.continueLast()]);
    });

    expect(engine.reply).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('chatting');
  });

  it('starts one new check-in when "Start fresh" is tapped twice', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    const { result } = await openChat(fakeEngine());

    await act(async () => {
      await Promise.all([result.current.startFresh(), result.current.startFresh()]);
    });

    expect(await allCheckins()).toHaveLength(2);
  });

  it('does nothing when asked to continue with nothing waiting', async () => {
    const engine = fakeEngine();
    const { result } = await openChat(engine);

    await act(async () => {
      await result.current.continueLast();
      await result.current.startFresh();
    });

    expect(result.current.status).toBe('chatting');
    expect(await allCheckins()).toHaveLength(1);
  });

  it('shows the plain problem screen when continuing fails, and asks again on retry', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    const engine = fakeEngine(firstQuestion);
    engine.reply.mockRejectedValueOnce(new Error('boom'));
    const { result } = await openChat(engine);

    await act(async () => {
      await result.current.continueLast();
    });
    expect(result.current.status).toBe('failed');

    await act(async () => {
      await result.current.retry();
    });
    expect(result.current.status).toBe('resume');
  });
});

describe('weather', () => {
  const weatherOf = async (id: string | null) => (await getCheckin(db, id as string))?.weather;

  it('looks the weather up for a new check-in and saves it with the check-in', async () => {
    lookup.mockResolvedValue(HOT);

    const { result } = await openChat(fakeEngine());

    expect(lookup).toHaveBeenCalledTimes(1);
    expect(await weatherOf(result.current.checkinId)).toEqual(HOT);
  });

  it('opens without weather when there is none', async () => {
    const { result } = await openChat(fakeEngine());

    expect(result.current.status).toBe('chatting');
    expect(await weatherOf(result.current.checkinId)).toBeNull();
  });

  it('does not look the weather up when a check-in is carried on with "Continue"', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    const { result } = await openChat(fakeEngine(firstQuestion));
    expect(lookup).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.continueLast();
    });
    expect(lookup).not.toHaveBeenCalled();
  });

  it('looks the weather up for "Start fresh" and for "startNew"', async () => {
    await leaveOpen('left-open', [['stomach ache', firstQuestion.message]]);
    const { result } = await openChat(fakeEngine());
    expect(result.current.status).toBe('resume');
    lookup.mockResolvedValue(HOT);

    await act(async () => {
      await result.current.startFresh();
    });
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(await weatherOf(result.current.checkinId)).toEqual(HOT);

    await act(async () => {
      await result.current.startNew();
    });
    expect(lookup).toHaveBeenCalledTimes(2);
    expect(await weatherOf(result.current.checkinId)).toEqual(HOT);
  });
});

describe("the smart chat's daily limit", () => {
  async function hitTheLimit() {
    await allowAi();
    const smart = fakeEngine();
    smart.reply.mockRejectedValueOnce(new AiLimitError());
    const opened = await openChat(smart, new PracticeEngine());
    await act(async () => {
      await opened.result.current.send('stomach ache');
    });
    return opened;
  }

  it('says so instead of offering to try again, and remembers today as a resting day', async () => {
    const { result } = await hitTheLimit();

    expect(result.current.error).toBe('limit');
    expect(result.current.options).toEqual([]);
    expect(await getSetting(db, 'aiRestDay')).toBe(localDay(new Date()));
  });

  it('carries on with a fresh practice check-in, leaving the smart one unfinished', async () => {
    const { result, makeEngine } = await hitTheLimit();
    const smartId = result.current.checkinId as string;

    await act(async () => {
      await result.current.carryOnPractice();
    });

    expect(makeEngine).toHaveBeenLastCalledWith('practice');
    expect(result.current).toMatchObject({ status: 'chatting', kind: 'practice', error: null });
    expect(result.current.checkinId).not.toBe(smartId);
    expect((await getCheckin(db, smartId))?.endedAt ?? null).toBeNull();
  });

  it('still takes an emergency in the same chat after the limit, and ends red at once without sending', async () => {
    await allowAi();
    const send = jest.fn(async () => {
      throw new AiLimitError();
    });
    const { result } = await openChat(new AiEngine(send));
    await act(async () => {
      await result.current.send('stomach ache');
    });
    expect(result.current.error).toBe('limit');

    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.send('he is not breathing');
    });

    expect(accepted).toBe(true);
    expect(result.current.result?.light).toBe('red');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('uses the age after the limit: a baby who takes no milk is let through as an emergency', async () => {
    await allowAi();
    await saveMember(db, member({ id: 'munni', name: 'Munni', age: 0 }));
    const send = jest.fn(async () => {
      throw new AiLimitError();
    });
    const { result } = await openChatFor('munni', new AiEngine(send));
    await act(async () => {
      await result.current.send('runny nose');
    });
    expect(result.current.error).toBe('limit');

    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.send('not taking milk since morning');
    });
    expect(accepted).toBe(true);
    expect(result.current.result?.light).toBe('red');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('does not take an ordinary answer in that chat after the limit', async () => {
    const { result } = await hitTheLimit();
    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.send('since yesterday');
    });
    expect(accepted).toBe(false);
  });

  it('says so, and carries on with practice, when the limit is hit while finishing a stored check-in', async () => {
    await allowAi();
    // A smart check-in the app closed on after the answer was saved and before the reply came.
    await startCheckin(db, 'papa', false, { newId: () => 'smart', now: () => new Date().toISOString() });
    await addMessage(db, 'smart', { role: 'assistant', text: opening.message });
    await addMessage(db, 'smart', { role: 'user', text: 'stomach ache' });
    await addMessage(db, 'smart', { role: 'assistant', text: firstQuestion.message, options: firstQuestion.options });
    await addMessage(db, 'smart', { role: 'user', text: 'very bad' });
    const smart = { ...fakeEngine(), resume: jest.fn(async () => firstQuestion) };
    smart.reply.mockRejectedValue(new AiLimitError());
    const { result } = await openChat(smart, new PracticeEngine());
    await act(async () => {
      await result.current.continueLast();
    });
    expect(result.current.error).toBe('limit');
    await act(async () => {
      await result.current.carryOnPractice();
    });
    expect(result.current).toMatchObject({ status: 'chatting', kind: 'practice', error: null });
    expect(await savedTexts('smart')).toContainEqual(['user', 'very bad']);
  });

  it('still ends red at once for an emergency in the practice chat that follows', async () => {
    const { result } = await hitTheLimit();
    await act(async () => {
      await result.current.carryOnPractice();
    });

    await act(async () => {
      await result.current.send('he is not breathing');
    });

    expect(result.current.result?.light).toBe('red');
  });
});

describe('useCareChat when the smart chat cannot reply', () => {
  it('carries on with a fresh practice check-in, leaving the smart one unfinished', async () => {
    await allowAi();
    const smart = fakeEngine();
    smart.reply.mockRejectedValueOnce(new Error('model unavailable'));
    const { result, makeEngine } = await openChat(smart, new PracticeEngine());
    await act(async () => {
      await result.current.send('stomach ache');
    });
    expect(result.current).toMatchObject({ kind: 'ai', error: 'reply' });
    const smartId = result.current.checkinId as string;

    await act(async () => {
      await result.current.carryOnPractice();
    });

    expect(makeEngine).toHaveBeenLastCalledWith('practice');
    expect(result.current).toMatchObject({ status: 'chatting', kind: 'practice', error: null });
    expect(result.current.checkinId).not.toBe(smartId);
    expect((await getCheckin(db, smartId))?.endedAt ?? null).toBeNull();
  });

  it('does not swap a practice chat that failed for another one', async () => {
    const practice = fakeEngine();
    practice.reply.mockRejectedValueOnce(new Error('engine exploded'));
    const { result, makeEngine } = await openChat(practice);
    await act(async () => {
      await result.current.send('stomach ache');
    });
    expect(result.current).toMatchObject({ kind: 'practice', error: 'reply' });
    const id = result.current.checkinId;
    const calls = makeEngine.mock.calls.length;

    await act(async () => {
      await result.current.carryOnPractice();
    });

    expect(result.current.checkinId).toBe(id);
    expect(result.current.error).toBe('reply');
    expect(makeEngine.mock.calls.length).toBe(calls);
  });
});

/** A reply the test lets through when it wants to. */
function held<T>() {
  let release: (value: T) => void = () => undefined;
  let fail: (error: Error) => void = () => undefined;
  const promise = new Promise<T>((resolve, reject) => {
    release = resolve;
    fail = reject;
  });
  return { promise, release: (value: T) => release(value), fail: (error: Error) => fail(error) };
}

/** Hold the next transaction just before it is kept: everything it does is done, and `release` lets it end. */
function holdNextSave() {
  const gate = held<void>();
  const real = db.tx.bind(db);
  jest.spyOn(db, 'tx').mockImplementationOnce((fn) =>
    real(async () => {
      await fn();
      await gate.promise;
    }),
  );
  return gate;
}

type Hook = Awaited<ReturnType<typeof openChat>>['result'];

/** Send something and wait for everything it sets off. */
async function say(result: Hook, text: string): Promise<boolean> {
  let accepted = false;
  await act(async () => {
    accepted = await result.current.send(text);
  });
  return accepted;
}

describe('an emergency is always taken', () => {
  const EMERGENCY = "he can't breathe";
  const calm: ModelTurn = {
    message: 'All fine.',
    options: [],
    done: true,
    result: { light: 'green', heading: 'Rest', reasons: [], doNow: [], watchFor: [], howToWatch: [], doctor: '' },
  };

  /** A chat with the real AI engine, whose model is `send`. */
  async function smartChat(send: (req: ChatRequest) => Promise<ModelTurn>) {
    await allowAi();
    await setSetting(db, 'language', 'English');
    return openChat(new AiEngine(send));
  }

  async function expectRed(result: Hook) {
    expect(result.current.result?.light).toBe('red');
    expect(result.current).toMatchObject({ error: null, unsaved: false, busy: false, options: [] });
    const saved = await getCheckin(db, result.current.checkinId as string);
    expect(saved?.light).toBe('red');
    expect(saved?.endedAt).not.toBeNull();
    expect((await savedTexts(result.current.checkinId)).slice(-2)).toEqual([
      ['user', EMERGENCY],
      ['assistant', result.current.messages.at(-1)?.text],
    ]);
  }

  it('after a reply that failed, without any network, keeping what the person first said', async () => {
    const send = jest.fn().mockRejectedValue(new Error('offline'));
    const { result } = await smartChat(send);
    await say(result, 'feeling low');
    expect(result.current.error).toBe('reply');

    expect(await say(result, EMERGENCY)).toBe(true);

    await expectRed(result);
    expect(send).toHaveBeenCalledTimes(1);
    expect((await getCheckin(db, result.current.checkinId as string))?.complaint).toBe('feeling low');
  });

  it('gives other words back after a reply that failed, so none are lost or mixed into the retry', async () => {
    const send = jest.fn().mockRejectedValue(new Error('offline'));
    const { result } = await smartChat(send);
    await say(result, 'feeling low');

    expect(await say(result, 'since yesterday')).toBe(false);
    expect(result.current.error).toBe('reply');
    expect(await savedTexts(result.current.checkinId)).toHaveLength(2);
  });

  it.each([
    ['a green result', async (reply: ReturnType<typeof held<ModelTurn>>) => reply.release(calm)],
    ['a failure', async (reply: ReturnType<typeof held<ModelTurn>>) => reply.fail(new Error('timed out'))],
  ])('while a reply is on its way, and %s that comes later changes nothing', async (_name, land) => {
    const reply = held<ModelTurn>();
    const { result } = await smartChat(() => reply.promise);
    // The words are accepted at once, so the text box is free while the reply is worked out.
    expect(await say(result, 'feeling low')).toBe(true);
    expect(result.current.busy).toBe(true);

    expect(await say(result, EMERGENCY)).toBe(true);
    await expectRed(result);

    await act(async () => {
      await land(reply);
    });
    await expectRed(result);
  });

  it('lets a new check-in begin at once after it, though the old reply is still on its way', async () => {
    const reply = held<ModelTurn>();
    const { result } = await smartChat(() => reply.promise);
    await say(result, 'feeling low');
    await say(result, EMERGENCY);
    const redId = result.current.checkinId;

    await act(async () => {
      await result.current.startNew();
    });

    expect(result.current.checkinId).not.toBe(redId);
    expect(result.current.result).toBeUndefined();
  });

  it('counts a double tap once', async () => {
    const { result } = await smartChat(jest.fn());
    let outcomes: boolean[] = [];
    await act(async () => {
      outcomes = await Promise.all([result.current.send(EMERGENCY), result.current.send(EMERGENCY)]);
    });
    expect(outcomes).toEqual([true, false]);
    await expectRed(result);
    expect((await savedTexts(result.current.checkinId)).filter(([role]) => role === 'user')).toHaveLength(1);
  });

  it('turns red even if the engine says something calmer or fails', async () => {
    for (const engine of [fakeEngine(firstQuestion), fakeEngine()]) {
      const { result, unmount } = await openChat(engine);
      expect(await say(result, EMERGENCY)).toBe(true);
      await expectRed(result);
      expect(result.current.result?.practice).toBe(true);
      await unmount();
    }
  });

  it('is on the screen even when it cannot be saved, says so, and is saved on retry', async () => {
    const { result } = await smartChat(jest.fn());
    const broken = jest.spyOn(db, 'tx').mockRejectedValue(new Error('disk full'));

    expect(await say(result, EMERGENCY)).toBe(true);
    expect(result.current.result?.light).toBe('red');
    expect(result.current).toMatchObject({ unsaved: true, error: null });

    broken.mockRestore();
    await act(async () => {
      await result.current.retry();
    });
    await expectRed(result);
  });

  it('shows a red reply that cannot be saved, and saves it on retry', async () => {
    const red: EngineTurn = { ...closing, result: suggestion('red') };
    const { result } = await openChat(fakeEngine(red));
    failReplySave();

    await say(result, 'a strange heaviness');
    expect(result.current.result?.light).toBe('red');
    expect(result.current).toMatchObject({ unsaved: true, error: null });

    await act(async () => {
      await result.current.retry();
    });
    expect(result.current.unsaved).toBe(false);
    expect((await getCheckin(db, result.current.checkinId as string))?.light).toBe('red');
    expect(result.current.messages).toHaveLength(3);
  });

  it('is saved without asking when only the first try fails', async () => {
    const { result } = await smartChat(jest.fn());
    jest.spyOn(db, 'tx').mockRejectedValueOnce(new Error('disk full'));

    await say(result, EMERGENCY);

    await expectRed(result);
  });

  it('comes after the answer that was still being saved, on the screen as in the database', async () => {
    const { result } = await smartChat(jest.fn());
    const saving = holdNextSave();
    let sent: Promise<boolean[]> = Promise.resolve([]);
    await act(async () => {
      sent = Promise.all([result.current.send('feeling low'), result.current.send(EMERGENCY)]);
    });
    expect(result.current.result?.light).toBe('red'); // not held up by the saving
    await act(async () => {
      saving.release();
      await sent;
    });

    await expectRed(result);
    expect(result.current.messages.map((m) => m.text).slice(1, 3)).toEqual(['feeling low', EMERGENCY]);
  });

  describe('and a red that is not saved yet', () => {
    const red: EngineTurn = { ...closing, result: suggestion('red') };

    /** A chat that shows a red it could not save, and the way to let saving work again. */
    async function unsavedRed(kind: 'typed' | 'reply') {
      const opened = await openChat(fakeEngine(red));
      let broken = true;
      const real = db.tx.bind(db);
      let count = 0;
      jest.spyOn(db, 'tx').mockImplementation((fn) => {
        count += 1;
        const letThrough = kind === 'reply' && count === 1; // the person's own words
        return broken && !letThrough ? Promise.reject(new Error('disk full')) : real(fn);
      });
      await say(opened.result, kind === 'typed' ? EMERGENCY : 'a strange heaviness');
      expect(opened.result.current).toMatchObject({ unsaved: true, result: { light: 'red' } });
      return { ...opened, redId: opened.result.current.checkinId as string, mend: () => (broken = false) };
    }

    it.each(['typed', 'reply'] as const)('is saved before a new check-in begins (%s)', async (kind) => {
      const { result, redId, mend } = await unsavedRed(kind);
      mend();

      await act(async () => {
        await result.current.startNew();
      });

      expect(result.current.checkinId).not.toBe(redId);
      expect(result.current).toMatchObject({ unsaved: false, result: undefined });
      expect((await getCheckin(db, redId))?.light).toBe('red');
      expect((await savedTexts(redId)).filter(([role]) => role === 'user')).toHaveLength(1);
    });

    it.each(['typed', 'reply'] as const)('is saved even if its check-in has gone meanwhile (%s)', async (kind) => {
      const { result, redId, mend } = await unsavedRed(kind);
      await db.run('DELETE FROM messages WHERE checkin_id = ?', [redId]);
      await db.run('DELETE FROM checkins WHERE id = ?', [redId]);
      mend();

      await act(async () => {
        await result.current.retry();
      });

      expect(result.current).toMatchObject({ unsaved: false, checkinId: redId });
      expect((await getCheckin(db, redId))?.light).toBe('red');
      expect(await savedTexts(redId)).toEqual(result.current.messages.map((m) => [m.role, m.text]));
    });

    it.each(['typed', 'reply'] as const)('stays on the screen when it still cannot be saved (%s)', async (kind) => {
      const { result, redId, mend } = await unsavedRed(kind);

      await act(async () => {
        await result.current.startNew();
      });
      expect(result.current).toMatchObject({ checkinId: redId, unsaved: true, busy: false, result: { light: 'red' } });

      mend();
      await act(async () => {
        await result.current.retry();
      });
      expect(result.current.unsaved).toBe(false);
      expect((await getCheckin(db, redId))?.light).toBe('red');
    });

    it.each(['typed', 'reply'] as const)('is tried once more when the person leaves the chat (%s)', async (kind) => {
      const { redId, mend, unmount } = await unsavedRed(kind);
      mend();
      await unmount();
      await waitFor(async () => expect((await getCheckin(db, redId))?.light).toBe('red'));
    });
  });

  it('is not left behind for the practice chat after the daily limit', async () => {
    const { result } = await smartChat(jest.fn().mockRejectedValue(new AiLimitError()));
    await say(result, 'feeling low');
    expect(result.current.error).toBe('limit');
    await say(result, EMERGENCY);
    const redId = result.current.checkinId;

    await act(async () => {
      await result.current.carryOnPractice();
    });

    expect(result.current.checkinId).toBe(redId);
    await expectRed(result);
  });

  it('wins over a practice chat that was just being opened instead', async () => {
    const send = jest.fn().mockRejectedValue(new Error('offline'));
    const { result } = await smartChat(send);
    await say(result, 'feeling low');
    const smartId = result.current.checkinId;
    const weather = held<Weather | null>();
    lookup.mockReturnValue(weather.promise);

    let carrying: Promise<void> = Promise.resolve();
    await act(async () => {
      carrying = result.current.carryOnPractice();
    });
    await say(result, EMERGENCY);
    await act(async () => {
      weather.release(null);
      await carrying;
    });

    expect(result.current.checkinId).toBe(smartId);
    await expectRed(result);
    expect(await allCheckins()).toHaveLength(1);
  });
});

describe('a reply that landed elsewhere', () => {
  const red: EngineTurn = { message: 'Get help now.', options: [], answered: 1, expected: 8, result: suggestion('red') };

  async function leaveSmart() {
    await allowAi();
    await startCheckin(db, 'papa', false, { newId: () => 'smart', now: () => new Date().toISOString() });
    await addMessage(db, 'smart', { role: 'assistant', text: opening.message });
    await addMessage(db, 'smart', { role: 'user', text: 'stomach ache' });
  }

  it('is shown with its red result when "Continue" is tapped after it, and nothing more can be said', async () => {
    await leaveSmart();
    const { result } = await openChat(fakeEngine());
    expect(result.current.status).toBe('resume');
    await persistReply(db, 'smart', red);

    await act(async () => {
      await result.current.continueLast();
    });

    expect(result.current).toMatchObject({ status: 'chatting', checkinId: 'smart', error: null });
    expect(result.current.result).toEqual(red.result);
    expect(await say(result, 'also a cough')).toBe(false);
    expect((await getCheckin(db, 'smart'))?.light).toBe('red');
  });

  it('is shown even if the smart chat was switched off meanwhile: nothing is sent', async () => {
    await leaveSmart();
    const { result } = await openChat(fakeEngine());
    await persistReply(db, 'smart', red);
    await setSetting(db, 'aiChat', 'off');

    await act(async () => {
      await result.current.continueLast();
    });

    expect(result.current.result?.light).toBe('red');
  });

  it('replaces the reply the open chat was waiting for', async () => {
    const reply = held<EngineTurn>();
    const engine = fakeEngine();
    engine.reply.mockReturnValueOnce(reply.promise);
    const { result } = await openChat(engine);
    await say(result, 'stomach ache');
    await persistReply(db, result.current.checkinId as string, red);

    await act(async () => {
      reply.release(secondQuestion);
    });

    await waitFor(() => expect(result.current.result?.light).toBe('red'));
    expect(result.current.messages.at(-1)?.text).toBe(red.message);
  });

  it('opens the chat at once while the missing reply is worked out, so an emergency can be typed', async () => {
    await leaveSmart();
    const { result } = await openChat(new AiEngine(() => new Promise<ModelTurn>(() => undefined)));

    await act(async () => {
      void result.current.continueLast();
    });
    await waitFor(() => expect(result.current.status).toBe('chatting'));
    expect(result.current).toMatchObject({ busy: true, error: null });

    expect(await say(result, 'he is not breathing')).toBe(true);
    expect(result.current.result?.light).toBe('red');
  });
});

describe('carrying on in practice', () => {
  it('brings the first words along and asks the next question', async () => {
    await allowAi();
    await setSetting(db, 'language', 'English');
    lookup.mockResolvedValueOnce(HOT);
    const smart = fakeEngine();
    smart.reply.mockRejectedValue(new Error('offline'));
    const { result } = await openChat(smart, new PracticeEngine());
    await say(result, 'feeling low');
    const smartId = result.current.checkinId as string;
    // In History the unanswered one says what it was about.
    expect((await getCheckin(db, smartId))?.complaint).toBe('feeling low');

    await act(async () => {
      await result.current.carryOnPractice();
    });

    expect(result.current.messages.map((m) => m.role)).toEqual(['assistant', 'user', 'assistant']);
    expect(result.current.messages[1].text).toBe('feeling low');
    expect(result.current.options.length).toBeGreaterThan(0);
    expect(await savedTexts(result.current.checkinId)).toEqual(result.current.messages.map((m) => [m.role, m.text]));
    expect((await getCheckin(db, result.current.checkinId as string))?.complaint).toBe('feeling low');
    expect(await getCheckin(db, smartId)).toMatchObject({ endedAt: null });
    // It began in the same weather, so a hot day still counts and nothing is looked up again.
    expect((await getCheckin(db, result.current.checkinId as string))?.weather).toEqual(HOT);
    expect(lookup).toHaveBeenCalledTimes(1);
  });
});

describe('the answer buttons', () => {
  it('ignore a tap in the first moment, and take it after that', async () => {
    let now = 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    const { result } = await openChat(fakeEngine(firstQuestion, secondQuestion));
    await say(result, 'stomach ache');

    now += ANSWER_GUARD_MS - 1;
    expect(result.current.canPick()).toBe(false);
    let taken: boolean | undefined;
    await act(async () => {
      taken = await result.current.pick('Mild');
    });
    expect(taken).toBe(false);
    expect(result.current.options).toEqual(['Mild', 'Severe']);

    now += 1;
    expect(result.current.canPick()).toBe(true);
    await act(async () => {
      taken = await result.current.pick('Mild');
    });
    expect(taken).toBe(true);
    expect(result.current.options).toEqual(['Yes', 'No']);

    // The next question's buttons have a moment of their own.
    await act(async () => {
      taken = await result.current.pick('Yes');
    });
    expect(taken).toBe(false);
  });
});

describe('taking back the last answer', () => {
  const NONE = questionBanks.English[0].options[0];
  const YES = questionBanks.English[0].options[1];

  async function practiceChat(...texts: string[]) {
    await setSetting(db, 'language', 'English');
    const opened = await openChat(new PracticeEngine(), new PracticeEngine(), new PracticeEngine());
    for (const text of texts) await say(opened.result, text);
    return opened.result;
  }

  it('asks the same question again, and scores only the new answer', async () => {
    const result = await practiceChat('headache', NONE);
    expect(result.current.canUndo).toBe(true);
    const keys = result.current.messages.map((m) => m.key);

    await act(async () => {
      await result.current.undoLast();
    });

    expect(result.current.messages.map((m) => m.key)).toEqual(keys.slice(0, 3));
    expect(result.current.options).toEqual(questionBanks.English[0].options);
    expect(result.current.answered).toBe(0);
    expect(await savedTexts(result.current.checkinId)).toEqual(result.current.messages.map((m) => [m.role, m.text]));
    expect(await allCheckins()).toHaveLength(1);
    expect((await getCheckin(db, result.current.checkinId as string))?.complaint).toBe('headache');

    await say(result, YES);
    expect(result.current.result?.light).toBe('red');
  });

  it('says so when it could not be saved, and can be tried again', async () => {
    const result = await practiceChat('headache', NONE);
    const broken = jest.spyOn(db, 'tx').mockRejectedValue(new Error('disk full'));
    await act(async () => {
      await result.current.undoLast();
    });
    expect(result.current).toMatchObject({ error: 'undo', canUndo: true, answered: 1 });

    broken.mockRestore();
    await act(async () => {
      await result.current.undoLast();
    });
    expect(result.current).toMatchObject({ error: null, answered: 0 });
  });

  it('goes back to the very start, where the complaint is asked again', async () => {
    const result = await practiceChat('headache');
    await act(async () => {
      await result.current.undoLast();
    });
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.canUndo).toBe(false);
    expect((await getCheckin(db, result.current.checkinId as string))?.complaint).toBe('');

    await say(result, 'cough');
    expect((await getCheckin(db, result.current.checkinId as string))?.complaint).toBe('cough');
  });

  it('leaves the check-in as it was when an emergency is typed while it is being taken back', async () => {
    const result = await practiceChat('headache', NONE);
    const id = result.current.checkinId as string;
    const copying = holdNextSave();
    let undoing: Promise<void> = Promise.resolve();
    let sent: Promise<boolean> = Promise.resolve(false);
    await act(async () => {
      undoing = result.current.undoLast();
      await new Promise((resolve) => setImmediate(resolve));
      sent = result.current.send("he can't breathe");
    });
    await act(async () => {
      copying.release();
      await Promise.all([undoing, sent]);
    });

    expect(result.current).toMatchObject({ checkinId: id, unsaved: false, result: { light: 'red' } });
    expect((await getCheckin(db, id))?.light).toBe('red');
    expect(await allCheckins()).toEqual([{ id }]);
  });

  it('is not possible once there is a result', async () => {
    const result = await practiceChat('headache', YES);
    expect(result.current.result?.light).toBe('red');
    expect(result.current.canUndo).toBe(false);

    await act(async () => {
      await result.current.undoLast();
    });

    expect(result.current.result?.light).toBe('red');
    expect((await getCheckin(db, result.current.checkinId as string))?.light).toBe('red');
  });

  it('is not offered in a smart chat', async () => {
    await allowAi();
    const { result } = await openChat(fakeEngine(firstQuestion));
    await say(result, 'stomach ache');
    expect(result.current.canUndo).toBe(false);
  });
});

describe('opening one check-in from History', () => {
  async function openOne(id: string, engine: CareEngine) {
    const makeEngine = jest.fn((_kind: EngineKind): CareEngine => engine);
    const hook = await renderHook(() => useCareChat('papa', makeEngine, id));
    await waitFor(() => expect(hook.result.current.status).not.toBe('loading'));
    return hook.result;
  }

  it('offers that one, not the newest', async () => {
    await leaveOpen('older', [['back pain', firstQuestion.message]]);
    await setComplaint(db, 'older', 'back pain');
    await leaveOpen('newer', [['cough', firstQuestion.message]]);

    const result = await openOne('older', fakeEngine(firstQuestion));
    expect(result.current).toMatchObject({ status: 'resume', resumable: { complaint: 'back pain' } });

    await act(async () => {
      await result.current.continueLast();
    });
    expect(result.current.checkinId).toBe('older');
  });

  it('shows a smart one to be read only while the smart chat is off, sends nothing, and can start a new one', async () => {
    await startCheckin(db, 'papa', false, { newId: () => 'smart', now: () => new Date().toISOString() });
    await addMessage(db, 'smart', { role: 'assistant', text: opening.message });
    await addMessage(db, 'smart', { role: 'user', text: 'stomach ache' });
    const engine = fakeEngine();

    const result = await openOne('smart', engine);

    expect(result.current).toMatchObject({ status: 'readonly', kind: 'ai', checkinId: 'smart', options: [], canUndo: false });
    expect(result.current.messages.map((m) => m.text)).toEqual([opening.message, 'stomach ache']);
    expect(await say(result, 'more')).toBe(false);
    expect(engine.reply).not.toHaveBeenCalled();
    expect(await savedTexts('smart')).toHaveLength(2);

    await act(async () => {
      await result.current.startNew();
    });
    expect(result.current).toMatchObject({ status: 'chatting', kind: 'practice' });
  });

  it('about someone who has died can be read, and nothing more is said or begun', async () => {
    await leaveOpen('older', [['back pain', firstQuestion.message]]);
    await saveMember(db, member({ id: 'papa', name: 'Papa', passedAway: true }));

    const result = await openOne('older', fakeEngine(firstQuestion));
    expect(result.current).toMatchObject({ status: 'readonly', checkinId: 'older', options: [], canUndo: false });
    expect(await say(result, 'more')).toBe(false);
    await act(async () => {
      await result.current.startNew();
    });

    expect(result.current).toMatchObject({ status: 'readonly', checkinId: 'older' });
    expect(await db.all('SELECT id FROM checkins', [])).toHaveLength(1);
  });

  it("ignores an id that is someone else's", async () => {
    await saveMember(db, member({ id: 'mummy', name: 'Mummy' }));
    await startCheckin(db, 'mummy', true, { newId: () => 'hers', now: () => new Date().toISOString() });
    await addMessage(db, 'hers', { role: 'user', text: 'private' });

    const result = await openOne('hers', fakeEngine());

    expect(result.current.status).toBe('chatting');
    expect(result.current.checkinId).not.toBe('hers');
    expect(JSON.stringify(result.current.messages)).not.toContain('private');
  });
});

describe('weather that is slow to come', () => {
  const weatherOf = async (id: string | null) => (await getCheckin(db, id as string))?.weather;

  beforeEach(() => jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] }));
  afterEach(() => jest.useRealTimers());

  async function openSlowly(engine: CareEngine, ...later: CareEngine[]) {
    const weather = held<Weather | null>();
    lookup.mockReturnValue(weather.promise);
    const queue = [engine, ...later];
    const hook = await renderHook(() => useCareChat('papa', () => queue.shift() ?? fakeEngine()));
    await act(async () => {
      for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
    });
    return { result: hook.result, weather };
  }

  it('names the person while it waits, and opens after a moment without it', async () => {
    const { result } = await openSlowly(fakeEngine());
    expect(result.current.status).toBe('loading');
    expect(result.current.member?.name).toBe('Papa');

    await act(async () => {
      await jest.advanceTimersByTimeAsync(WEATHER_OPEN_MS);
    });
    expect(result.current.status).toBe('chatting');
  });

  it('still counts it, once it is found, from the first answer on', async () => {
    const second = fakeEngine(firstQuestion);
    const { result, weather } = await openSlowly(fakeEngine(), second);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(WEATHER_OPEN_MS);
    });
    const shown = result.current.messages.map((m) => m.text);

    await act(async () => {
      weather.release(HOT);
      await result.current.send('stomach ache');
    });
    await waitFor(() => expect(result.current.busy).toBe(false));

    expect(await weatherOf(result.current.checkinId)).toEqual(HOT);
    expect((second.start.mock.calls[0] as unknown[])[0]).toMatchObject({ weather: HOT });
    expect(second.reply).toHaveBeenCalledWith('stomach ache');
    expect(result.current.messages.map((m) => m.text)).toEqual([...shown, 'stomach ache', firstQuestion.message]);
    expect(await savedTexts(result.current.checkinId)).toEqual(result.current.messages.map((m) => [m.role, m.text]));
    expect(await allCheckins()).toHaveLength(1);
  });

  /** The chat open, with the lookup still going. */
  async function openedWithout(engine: CareEngine, ...later: CareEngine[]) {
    const opened = await openSlowly(engine, ...later);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(WEATHER_OPEN_MS);
    });
    expect(opened.result.current.status).toBe('chatting');
    return opened;
  }

  it('saves and shows the first answer at once, and only the reply to it waits', async () => {
    const second = fakeEngine(firstQuestion);
    const { result, weather } = await openedWithout(fakeEngine(), second);
    const id = result.current.checkinId;

    expect(await say(result, 'stomach ache')).toBe(true); // the lookup is still going
    expect(result.current.messages.at(-1)).toMatchObject({ role: 'user', text: 'stomach ache' });
    expect(result.current.busy).toBe(true);
    expect((await savedTexts(id)).at(-1)).toEqual(['user', 'stomach ache']);

    await act(async () => {
      weather.release(HOT);
    });
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(result.current.checkinId).toBe(id);
    expect(await weatherOf(id)).toEqual(HOT);
    expect(second.reply).toHaveBeenCalledWith('stomach ache');
    expect(result.current.messages.at(-1)?.text).toBe(firstQuestion.message);
  });

  it('lets an emergency be typed and sent from the real text box after a first answer', async () => {
    const weather = held<Weather | null>();
    lookup.mockReturnValue(weather.promise);
    await setSetting(db, 'language', 'English');
    const makeEngine = () => new PracticeEngine();
    let chat = null as ReturnType<typeof useCareChat> | null;
    function Chat() {
      chat = useCareChat('papa', makeEngine);
      return chat.status === 'chatting' ? createElement(Composer, { lang: chat.lang, onSend: chat.send }) : null;
    }
    await render(createElement(ThemeProvider, null, createElement(Chat)));
    for (let i = 0; i < 20; i++) await act(async () => new Promise<void>((resolve) => setImmediate(resolve)));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(WEATHER_OPEN_MS);
    });

    for (const words of ['he feels unwell', "he can't breathe"]) {
      await fireEvent.changeText(screen.getByTestId('composer-input'), words);
      await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
      await act(async () => {
        for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
      });
    }

    expect(chat?.result?.light).toBe('red');
    expect(screen.getByTestId('composer-input').props.value).toBe('');
    await act(async () => {
      weather.release(HOT);
    });
    expect((await getCheckin(db, chat?.checkinId as string))?.light).toBe('red');
    expect(chat?.messages.map((m) => m.role)).toEqual(['assistant', 'user', 'user', 'assistant']);
  });

  it('never undoes an emergency that is typed while its reading is being saved', async () => {
    const second = new PracticeEngine();
    const { result, weather } = await openedWithout(new PracticeEngine(), second);
    const id = result.current.checkinId as string;
    await say(result, 'headache');
    const saving = holdNextSave();
    let sent: Promise<boolean> = Promise.resolve(false);
    await act(async () => {
      weather.release(HOT);
      for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
      sent = result.current.send("he can't breathe");
    });
    expect(result.current.result?.light).toBe('red');
    await act(async () => {
      saving.release();
      await sent;
    });

    expect(result.current).toMatchObject({ checkinId: id, unsaved: false, result: { light: 'red' } });
    expect(await getCheckin(db, id)).toMatchObject({ light: 'red', weather: HOT });
    expect(result.current.messages).toHaveLength(4);
    expect(await allCheckins()).toHaveLength(1);
  });

  it('opens the practice chat that takes over after the same moment, and counts it from the next answer', async () => {
    await allowAi();
    await setSetting(db, 'language', 'English');
    const smart = fakeEngine();
    smart.reply.mockRejectedValue(new Error('offline'));
    const { result, weather } = await openSlowly(smart, new PracticeEngine(), new PracticeEngine());
    await act(async () => {
      weather.release(null);
    });
    await say(result, 'feeling low');
    const again = held<Weather | null>();
    lookup.mockReturnValue(again.promise);

    await act(async () => {
      void result.current.carryOnPractice();
      for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
      await jest.advanceTimersByTimeAsync(WEATHER_OPEN_MS);
    });
    expect(result.current).toMatchObject({ kind: 'practice', busy: false, error: null });
    const id = result.current.checkinId;
    expect(result.current.messages).toHaveLength(3);

    await act(async () => {
      again.release(HOT);
      await result.current.send(questionBanks.English[0].options[0]);
    });
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(result.current).toMatchObject({ checkinId: id, answered: 1 });
    expect(await weatherOf(id)).toEqual(HOT);
  });

  it('never keeps an emergency waiting for it', async () => {
    const { result } = await openSlowly(new PracticeEngine());
    await act(async () => {
      await jest.advanceTimersByTimeAsync(WEATHER_OPEN_MS);
    });

    await say(result, "he can't breathe"); // the lookup is still going

    expect(result.current.result?.light).toBe('red');
    expect((await getCheckin(db, result.current.checkinId as string))?.light).toBe('red');
  });
});
