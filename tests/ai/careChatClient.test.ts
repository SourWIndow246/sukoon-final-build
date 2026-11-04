/** @jest-environment node */
// sendCareChat talks to the deployed `care-chat` function through the Supabase client. The client is
// replaced throughout: nothing here may touch the network.

import type { ChatRequest, ModelTurn } from '../../supabase/functions/_shared/careChat';
import { getSupabase, readCachedUserId } from '../../src/auth/supabase';
import {
  AiLimitError,
  CARE_CHAT_TIMEOUT_MS,
  SESSION_TIMEOUT_MS,
  isAiLimitError,
  sendCareChat,
} from '../../src/ai/careChatClient';

jest.mock('../../src/auth/supabase', () => ({ getSupabase: jest.fn(), readCachedUserId: jest.fn() }));

const mockGetSupabase = getSupabase as jest.Mock;
const mockReadCachedUserId = readCachedUserId as jest.Mock;

const REQUEST: ChatRequest = {
  lang: 'English',
  profile: {
    relation: 'Mother',
    age: 60,
    gender: 'Female',
    kind: 'Adult',
    conditions: [],
    allergies: [],
    medicines: [],
    familyFlags: [],
  },
  transcript: [{ role: 'user', text: 'I have a fever' }],
};
const TURN: ModelTurn = { message: 'Since when?', options: ['Today', 'Yesterday'], done: false };

type Fakes = { getSession: jest.Mock; invoke: jest.Mock };

function fakeClient(over: Partial<Fakes> = {}): Fakes {
  const fakes: Fakes = {
    getSession: jest.fn(async () => ({ data: { session: { access_token: 'token' } }, error: null })),
    invoke: jest.fn(async () => ({ data: { turn: TURN }, error: null })),
    ...over,
  };
  mockGetSupabase.mockReturnValue({ auth: { getSession: fakes.getSession }, functions: { invoke: fakes.invoke } });
  return fakes;
}

beforeEach(() => {
  mockGetSupabase.mockReset();
  mockReadCachedUserId.mockReset();
  mockReadCachedUserId.mockResolvedValue('user-1');
});

afterEach(() => {
  jest.useRealTimers();
});

describe('sendCareChat', () => {
  it('returns the turn, calling care-chat with the request as the body', async () => {
    const { invoke } = fakeClient();
    await expect(sendCareChat(REQUEST)).resolves.toEqual(TURN);
    expect(invoke).toHaveBeenCalledWith('care-chat', { body: REQUEST });
  });

  it('throws when the build has no Supabase client', async () => {
    mockGetSupabase.mockReturnValue(null);
    await expect(sendCareChat(REQUEST)).rejects.toThrow(Error);
  });

  it('throws, without touching the session or the function, when no account is saved on the phone', async () => {
    mockReadCachedUserId.mockResolvedValue(null);
    const { getSession, invoke } = fakeClient();
    await expect(sendCareChat(REQUEST)).rejects.toThrow(Error);
    expect(getSession).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('throws, without calling the function, when the saved session cannot be renewed', async () => {
    const { invoke } = fakeClient({ getSession: jest.fn(async () => ({ data: { session: null }, error: null })) });
    await expect(sendCareChat(REQUEST)).rejects.toThrow(Error);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('gives the session step its own short limit, well inside the whole budget', () => {
    expect(SESSION_TIMEOUT_MS).toBe(5_000);
    expect(SESSION_TIMEOUT_MS).toBeLessThan(CARE_CHAT_TIMEOUT_MS);
  });

  it('fails after the session limit, not the full timeout, when the session never comes back', async () => {
    jest.useFakeTimers();
    const { invoke } = fakeClient({ getSession: jest.fn(() => new Promise(() => undefined)) });
    let outcome = 'pending';
    sendCareChat(REQUEST).then(
      () => (outcome = 'resolved'),
      () => (outcome = 'rejected'),
    );
    await jest.advanceTimersByTimeAsync(SESSION_TIMEOUT_MS - 1);
    expect(outcome).toBe('pending');
    await jest.advanceTimersByTimeAsync(1);
    expect(outcome).toBe('rejected');
    expect(invoke).not.toHaveBeenCalled();
  });

  it('does not let a quick session cut the function call short', async () => {
    jest.useFakeTimers();
    fakeClient({ invoke: jest.fn(() => new Promise((resolve) => setTimeout(() => resolve({ data: { turn: TURN }, error: null }), 30_000))) });
    const pending = sendCareChat(REQUEST);
    await jest.advanceTimersByTimeAsync(30_000);
    await expect(pending).resolves.toEqual(TURN);
  });

  it('throws when the function reports an error, without repeating what it said', async () => {
    fakeClient({ invoke: jest.fn(async () => ({ data: null, error: new Error('secret fever details') })) });
    const failure = await sendCareChat(REQUEST).then(
      () => undefined,
      (error: Error) => error,
    );
    expect(failure).toBeInstanceOf(Error);
    expect(failure?.message).not.toContain('secret fever details');
  });

  it('throws when the call itself rejects', async () => {
    fakeClient({ invoke: jest.fn(() => Promise.reject(new Error('offline'))) });
    await expect(sendCareChat(REQUEST)).rejects.toThrow(Error);
  });

  it.each([
    ['no data', null],
    ['no turn', {}],
    ['a turn that is not an object', { turn: 'hello' }],
  ])('throws when the response has %s', async (_name, data) => {
    fakeClient({ invoke: jest.fn(async () => ({ data, error: null })) });
    await expect(sendCareChat(REQUEST)).rejects.toThrow(Error);
  });

  it('uses a 40 second timeout', () => {
    expect(CARE_CHAT_TIMEOUT_MS).toBe(40_000);
  });

  it('gives up after the timeout, and not before', async () => {
    jest.useFakeTimers();
    fakeClient({ invoke: jest.fn(() => new Promise(() => undefined)) });
    let outcome = 'pending';
    sendCareChat(REQUEST).then(
      () => (outcome = 'resolved'),
      () => (outcome = 'rejected'),
    );
    await jest.advanceTimersByTimeAsync(CARE_CHAT_TIMEOUT_MS - 1);
    expect(outcome).toBe('pending');
    await jest.advanceTimersByTimeAsync(1);
    expect(outcome).toBe('rejected');
  });
});

describe('the daily limit', () => {
  // What supabase-js gives back for a non-2xx answer: an error whose context is the raw Response.
  const httpError = (status: number, body: string) => ({
    data: null,
    error: { name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: new Response(body, { status }) },
  });

  it('turns a 429 "daily limit" into an AiLimitError', async () => {
    fakeClient({ invoke: jest.fn(async () => httpError(429, '{"error":"daily limit"}')) });
    const failure = await sendCareChat(REQUEST).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(AiLimitError);
    expect(isAiLimitError(failure)).toBe(true);
  });

  it('never carries the request in the limit error', async () => {
    fakeClient({ invoke: jest.fn(async () => httpError(429, '{"error":"daily limit"}')) });
    const failure = (await sendCareChat(REQUEST).catch((e: unknown) => e)) as Error;
    expect(failure.message).not.toContain('fever');
    expect(failure.message).not.toContain('Mother');
  });

  it("recognises the limit in the phone's own response type, which is not Node's Response", async () => {
    // expo/fetch hands supabase-js a FetchResponse: the same shape, but not an instance of Response.
    const phoneResponse = {
      status: 429,
      clone: () => ({ json: async () => ({ error: 'daily limit' }) }),
      json: async () => ({ error: 'daily limit' }),
    };
    fakeClient({ invoke: jest.fn(async () => ({ data: null, error: { name: 'FunctionsHttpError', context: phoneResponse } })) });
    const failure = await sendCareChat(REQUEST).catch((e: unknown) => e);
    expect(isAiLimitError(failure)).toBe(true);
  });

  it.each([
    ['another 429', 429, '{"error":"too many requests"}'],
    ['a 429 with no JSON', 429, 'slow down'],
    ['a 500', 500, '{"error":"daily limit"}'],
  ])('treats %s as an ordinary failure', async (_label, status, body) => {
    fakeClient({ invoke: jest.fn(async () => httpError(status, body)) });
    const failure = await sendCareChat(REQUEST).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(Error);
    expect(isAiLimitError(failure)).toBe(false);
  });
});
