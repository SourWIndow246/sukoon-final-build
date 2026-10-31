/** @jest-environment node */
// sendCareChat talks to the deployed `care-chat` function through the Supabase client. The client is
// replaced throughout: nothing here may touch the network.

import type { ChatRequest, ModelTurn } from '../../supabase/functions/_shared/careChat';
import { getSupabase } from '../../src/auth/supabase';
import { CARE_CHAT_TIMEOUT_MS, sendCareChat } from '../../src/ai/careChatClient';

jest.mock('../../src/auth/supabase', () => ({ getSupabase: jest.fn() }));

const mockGetSupabase = getSupabase as jest.Mock;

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

  it('throws, without calling the function, when nobody is signed in', async () => {
    const { invoke } = fakeClient({ getSession: jest.fn(async () => ({ data: { session: null }, error: null })) });
    await expect(sendCareChat(REQUEST)).rejects.toThrow(Error);
    expect(invoke).not.toHaveBeenCalled();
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
