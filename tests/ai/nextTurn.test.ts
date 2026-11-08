import {
  CONTINUE_LINE,
  EARLY_FINISH_NUDGE,
  EARLY_RED_NUDGE,
  SECOND_LOOK_TIMEOUT_MS,
  nextTurn,
  type AskResult,
} from '../../supabase/functions/_shared/careChat';
import { modelAsk, type ModelReply } from '../../supabase/functions/_shared/gemini';

const GOOD = JSON.stringify({ message: 'Is there any cough?', options: ['Yes', 'No'], done: false });
const GOOD_TURN = { message: 'Is there any cough?', options: ['Yes', 'No'], done: false };
const GOOD_2 = JSON.stringify({ message: 'Any vomiting?', options: [], done: false });

const resultOf = (light: string) => ({
  light,
  heading: 'This looks mild',
  reasons: ['No warning signs'],
  doNow: ['Rest and drink water'],
  watchFor: ['Trouble breathing'],
  howToWatch: ['Check again tonight'],
  doctor: 'See a doctor if it lasts more than two days.',
});
const FINISH = JSON.stringify({ message: 'All done.', options: [], done: true, result: resultOf('green') });
const FINISH_TURN = { message: 'All done.', options: [], done: true, result: resultOf('green') };

type Body = { contents: unknown[] };
const body = (): Body => ({ contents: [{ role: 'user', parts: [{ text: 'context' }] }] });

// An ask() that returns the given answers one after the other and remembers the bodies it saw.
function fakeAsk(...answers: AskResult[]) {
  const seen: Body[] = [];
  const ask = jest.fn(async (b: Body, _options?: { timeoutMs?: number; only?: number }): Promise<AskResult> => {
    seen.push(b);
    const next = answers.shift();
    if (!next) throw new Error('ask called more often than expected');
    return next;
  });
  return { ask, seen };
}

describe('nextTurn', () => {
  it('returns the turn from the first good answer with one call', async () => {
    const { ask } = fakeAsk({ text: GOOD });
    await expect(nextTurn(ask, body(), 2, 'English')).resolves.toEqual(GOOD_TURN);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('returns a late finish from the first answer with one call', async () => {
    const { ask } = fakeAsk({ text: FINISH });
    await expect(nextTurn(ask, body(), 4, 'English')).resolves.toEqual(FINISH_TURN);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('tries once more after a retryable failure and returns the good answer', async () => {
    const { ask, seen } = fakeAsk({ retryable: true }, { text: GOOD });
    await expect(nextTurn(ask, body(), 2, 'English')).resolves.toEqual(GOOD_TURN);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(seen[1]).toEqual(body());
  });

  it('gives up with null after two retryable failures', async () => {
    const { ask } = fakeAsk({ retryable: true }, { retryable: true });
    await expect(nextTurn(ask, body(), 2, 'English')).resolves.toBeNull();
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('does not retry a failure that is not retryable', async () => {
    const { ask } = fakeAsk({ retryable: false });
    await expect(nextTurn(ask, body(), 2, 'English')).resolves.toBeNull();
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('asks again, without a nudge, after an unparseable first answer, and returns the good retry', async () => {
    const { ask, seen } = fakeAsk({ text: 'not json {' }, { text: GOOD });
    await expect(nextTurn(ask, body(), 2, 'English')).resolves.toEqual(GOOD_TURN);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(seen[1]).toEqual(body());
  });

  it('asks again after a first answer that carries dose advice', async () => {
    const dosed = JSON.stringify({ message: 'Give 2 tablets of paracetamol now.', options: [], done: false });
    const { ask } = fakeAsk({ text: dosed }, { text: GOOD });
    await expect(nextTurn(ask, body(), 2, 'English')).resolves.toEqual(GOOD_TURN);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('returns null when both answers are unparseable', async () => {
    const { ask } = fakeAsk({ text: 'nope' }, { text: 'still nope' });
    await expect(nextTurn(ask, body(), 2, 'English')).resolves.toBeNull();
  });

  describe('an early green or yellow finish', () => {
    it('retries once with the nudge added and returns the better answer', async () => {
      const { ask, seen } = fakeAsk({ text: FINISH }, { text: GOOD_2 });
      const turn = await nextTurn(ask, body(), 2, 'English');
      expect(turn).toEqual({ message: 'Any vomiting?', options: [], done: false });
      expect(ask).toHaveBeenCalledTimes(2);
      expect(seen[0]).toEqual(body());
      expect(seen[1].contents).toEqual([
        ...body().contents,
        { role: 'user', parts: [{ text: EARLY_FINISH_NUDGE }] },
      ]);
    });

    it('does not change the body it was given', async () => {
      const original = body();
      const { ask } = fakeAsk({ text: FINISH }, { text: GOOD_2 });
      await nextTurn(ask, original, 2, 'English');
      expect(original).toEqual(body());
    });

    it('returns the held-back question when the retry fails', async () => {
      const { ask } = fakeAsk({ text: FINISH }, { retryable: true });
      await expect(nextTurn(ask, body(), 2, 'Hinglish')).resolves.toEqual({
        message: CONTINUE_LINE.Hinglish,
        options: [],
        done: false,
      });
      expect(ask).toHaveBeenCalledTimes(2);
    });

    it('returns the held-back question when the retry fails for good', async () => {
      const { ask } = fakeAsk({ text: FINISH }, { retryable: false });
      await expect(nextTurn(ask, body(), 3, 'Hindi')).resolves.toEqual({
        message: CONTINUE_LINE.Hindi,
        options: [],
        done: false,
      });
    });

    it('returns the held-back question when the retry is unparseable', async () => {
      const { ask } = fakeAsk({ text: FINISH }, { text: 'not json {' });
      await expect(nextTurn(ask, body(), 1, 'English')).resolves.toEqual({
        message: CONTINUE_LINE.English,
        options: [],
        done: false,
      });
    });

    it('returns the held-back question when the retry finishes early again', async () => {
      const { ask } = fakeAsk({ text: FINISH }, { text: FINISH });
      await expect(nextTurn(ask, body(), 2, 'English')).resolves.toEqual({
        message: CONTINUE_LINE.English,
        options: [],
        done: false,
      });
    });

  });

  describe('an early red finish', () => {
    const red = JSON.stringify({ message: 'Get help.', options: [], done: true, result: resultOf('red') });

    it('asks once more with the red nudge, and shows the question when the second look asks one', async () => {
      const { ask, seen } = fakeAsk({ text: red }, { text: GOOD });
      await expect(nextTurn(ask, body(), 1, 'English')).resolves.toEqual(GOOD_TURN);
      expect(ask).toHaveBeenCalledTimes(2);
      // The model sees its own red answer, then the nudge about it.
      expect(seen[1].contents.slice(-2)).toEqual([
        { role: 'model', parts: [{ text: red }] },
        { role: 'user', parts: [{ text: EARLY_RED_NUDGE }] },
      ]);
    });

    it('gives the second look a short time limit, so the red still reaches the phone in time', async () => {
      const { ask } = fakeAsk({ text: red }, { text: GOOD });
      await nextTurn(ask, body(), 1, 'English');
      expect(ask.mock.calls[0][1]).toBeUndefined();
      expect(ask.mock.calls[1][1]).toEqual({ timeoutMs: SECOND_LOOK_TIMEOUT_MS });
      expect(SECOND_LOOK_TIMEOUT_MS).toBeLessThanOrEqual(8000);
    });

    it.each([
      ['the big Groq model', 0],
      ['the small Groq model', 1],
      ['a Gemini model', 2],
    ])('lets only the model that gave the red take the second look: %s', async (_label, by) => {
      const { ask } = fakeAsk({ text: red, by }, { text: GOOD });
      await nextTurn(ask, body(), 1, 'English');
      expect(ask.mock.calls[1][1]).toEqual({ timeoutMs: SECOND_LOOK_TIMEOUT_MS, only: by });
    });

    it('keeps the red when the model that gave it is too busy for the second look', async () => {
      const { ask } = fakeAsk({ text: red, by: 0 }, { retryable: true });
      const turn = await nextTurn(ask, body(), 1, 'English');
      expect(turn?.result?.light).toBe('red');
    });

    it('keeps the red with the real model list when only a stand-in model is free for the second look', async () => {
      // The big model gives the red, then is busy; the small one would ask a question if it were asked.
      const replies: Record<string, ModelReply[]> = {
        big: [{ text: red }, { retryable: true, busy: true }],
        small: [{ text: GOOD }],
        gemini: [{ text: GOOD }],
      };
      const asked: string[] = [];
      const call = async (model: string): Promise<ModelReply> => {
        asked.push(model);
        return replies[model].shift() ?? { retryable: true, busy: true };
      };
      const turn = await nextTurn(modelAsk(call, ['big', 'small', 'gemini']), body(), 1, 'English');
      expect(turn?.result?.light).toBe('red');
      expect(asked).toEqual(['big', 'big']);
    });

    it('keeps a red from Gemini when the Groq models are free again for the second look', async () => {
      // Both Groq models were busy, Gemini gave the red; on the second look only Gemini is asked.
      const replies: Record<string, ModelReply[]> = {
        big: [{ retryable: true, busy: true }, { text: GOOD }],
        small: [{ retryable: true, busy: true }, { text: GOOD }],
        gemini: [{ text: red }, { text: red }],
      };
      const asked: string[] = [];
      const call = async (model: string): Promise<ModelReply> => {
        asked.push(model);
        return replies[model].shift() ?? { retryable: true, busy: true };
      };
      const turn = await nextTurn(modelAsk(call, ['big', 'small', 'gemini']), body(), 1, 'English');
      expect(turn?.result?.light).toBe('red');
      expect(asked).toEqual(['big', 'small', 'gemini', 'gemini']);
    });

    it('keeps red when the second look says red again', async () => {
      const { ask } = fakeAsk({ text: red }, { text: red });
      const turn = await nextTurn(ask, body(), 0, 'English');
      expect(turn?.result?.light).toBe('red');
    });

    it.each([
      ['fails', { retryable: true }],
      ['fails for good', { retryable: false }],
      ['is unparseable', { text: 'not json' }],
    ])('keeps the first red when the second look %s', async (_label, second) => {
      const { ask } = fakeAsk({ text: red }, second as AskResult);
      const turn = await nextTurn(ask, body(), 2, 'English');
      expect(turn?.done).toBe(true);
      expect(turn?.result?.light).toBe('red');
    });

    it('holds back a green or yellow that the second look gives too early', async () => {
      const { ask } = fakeAsk({ text: red }, { text: FINISH });
      await expect(nextTurn(ask, body(), 1, 'English')).resolves.toEqual({
        message: CONTINUE_LINE.English,
        options: [],
        done: false,
      });
    });

    it('keeps a red after 4 answers without asking again', async () => {
      const { ask } = fakeAsk({ text: red });
      const turn = await nextTurn(ask, body(), 4, 'English');
      expect(turn?.result?.light).toBe('red');
      expect(ask).toHaveBeenCalledTimes(1);
    });
  });
});
