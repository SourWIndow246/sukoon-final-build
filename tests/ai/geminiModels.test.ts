import {
  DEFAULT_FALLBACK_MODELS,
  DEFAULT_MODEL,
  askModels,
  geminiModels,
  isBusyStatus,
  modelAsk,
  withinBudget,
  type ModelReply,
} from '../../supabase/functions/_shared/gemini';

// A call() that returns the given replies one after the other and remembers which model it was asked.
function fakeCall(...replies: ModelReply[]) {
  const models: string[] = [];
  const timeouts: (number | undefined)[] = [];
  const call = jest.fn(async (model: string, _body: object, timeoutMs?: number) => {
    models.push(model);
    timeouts.push(timeoutMs);
    const next = replies.shift();
    if (next === undefined) throw new Error('asked once too often');
    return next;
  });
  return { call, models, timeouts };
}

const BUSY: ModelReply = { retryable: true, busy: true };
const TIMED_OUT: ModelReply = { retryable: true, busy: false };
const REFUSED: ModelReply = { retryable: false, busy: false };

describe('geminiModels', () => {
  it('uses the default model and then the default fallbacks', () => {
    expect(geminiModels(undefined, undefined)).toEqual([DEFAULT_MODEL, ...DEFAULT_FALLBACK_MODELS]);
    expect(DEFAULT_FALLBACK_MODELS.length).toBeGreaterThan(0);
    expect(DEFAULT_FALLBACK_MODELS).not.toContain(DEFAULT_MODEL);
  });

  it('takes the main model and a comma-separated fallback list from settings', () => {
    expect(geminiModels(' model-a ', 'model-b, model-c ,')).toEqual(['model-a', 'model-b', 'model-c']);
  });

  it('treats a blank setting as unset', () => {
    expect(geminiModels('  ', '')).toEqual([DEFAULT_MODEL, ...DEFAULT_FALLBACK_MODELS]);
  });

  it('turns fallbacks off with "none"', () => {
    expect(geminiModels('model-a', 'none')).toEqual(['model-a']);
  });

  it('lists each model once', () => {
    expect(geminiModels('model-a', 'model-a,model-b,model-b')).toEqual(['model-a', 'model-b']);
  });
});

describe('isBusyStatus', () => {
  it('counts overload and rate limits as busy, not other failures', () => {
    expect([429, 500, 503, 504].map(isBusyStatus)).toEqual([true, true, true, true]);
    expect([400, 401, 403, 404].map(isBusyStatus)).toEqual([false, false, false, false]);
  });
});

describe('askModels', () => {
  it('asks only the first model when it answers', async () => {
    const { call, models } = fakeCall({ text: 'hello' });
    await expect(askModels(call, ['a', 'b'], {})).resolves.toEqual({ text: 'hello', by: 0 });
    expect(models).toEqual(['a']);
  });

  it('asks the next model when the first is busy, and says which one answered', async () => {
    const { call, models } = fakeCall(BUSY, { text: 'from b' });
    await expect(askModels(call, ['a', 'b'], {})).resolves.toEqual({ text: 'from b', by: 1 });
    expect(models).toEqual(['a', 'b']);
  });

  it('asks only the model named, and no other when it is busy', async () => {
    const { call, models } = fakeCall(BUSY, { text: 'from b' });
    await expect(askModels(call, ['a', 'b'], {}, undefined, 0)).resolves.toEqual({ retryable: true });
    expect(models).toEqual(['a']);
  });

  it('asks only the model named when it is later in the list', async () => {
    const { call, models } = fakeCall({ text: 'from b' });
    await expect(askModels(call, ['a', 'b'], {}, undefined, 1)).resolves.toEqual({ text: 'from b', by: 1 });
    expect(models).toEqual(['b']);
  });

  it('asks no model when the one named is not in the list', async () => {
    const { call, models } = fakeCall();
    await expect(askModels(call, ['a', 'b'], {}, undefined, 5)).resolves.toEqual({ retryable: false });
    expect(models).toEqual([]);
  });

  it('builds the ask the chat uses, passing the time limit and the one model on', async () => {
    const { call, models, timeouts } = fakeCall({ text: 'from b' });
    const ask = modelAsk(call, ['a', 'b']);
    await expect(ask({}, { timeoutMs: 7000, only: 1 })).resolves.toEqual({ text: 'from b', by: 1 });
    expect(models).toEqual(['b']);
    expect(timeouts).toEqual([7000]);
  });

  it('does not wait on a second model after the first ran out of time', async () => {
    const { call, models } = fakeCall(TIMED_OUT);
    await expect(askModels(call, ['a', 'b'], {})).resolves.toEqual({ retryable: true });
    expect(models).toEqual(['a']);
  });

  it('says to try again later when every model is busy', async () => {
    const { call, models } = fakeCall(BUSY, BUSY);
    await expect(askModels(call, ['a', 'b'], {})).resolves.toEqual({ retryable: true });
    expect(models).toEqual(['a', 'b']);
  });

  it('still says to try again when the first was busy and the fallback refused', async () => {
    const { call } = fakeCall(BUSY, REFUSED);
    await expect(askModels(call, ['a', 'b'], {})).resolves.toEqual({ retryable: true });
  });

  it('does not try again when the only model refused', async () => {
    const { call } = fakeCall(REFUSED);
    await expect(askModels(call, ['a', 'b'], {})).resolves.toEqual({ retryable: false });
  });

  it('passes the same body and time limit to every model', async () => {
    const body = { contents: [] };
    const { call, timeouts } = fakeCall(BUSY, { text: 'ok' });
    await askModels(call, ['a', 'b'], body, 7000);
    expect(call.mock.calls.map((args) => args[1])).toEqual([body, body]);
    expect(timeouts).toEqual([7000, 7000]);
  });
});

describe('withinBudget', () => {
  it('gives each call its own limit, or what is left of the whole reply when that is shorter', async () => {
    let now = 0;
    const { call, timeouts } = fakeCall({ text: '1' }, { text: '2' }, { text: '3' });
    const held = withinBudget(call, 25000, 15000, () => now);
    await held('a', {});
    now = 14000;
    await held('a', {}, 7000);
    await held('a', {});
    expect(timeouts).toEqual([15000, 7000, 11000]);
  });

  it('makes no call once the time is used up, and does not ask to be tried again', async () => {
    let now = 0;
    const { call } = fakeCall();
    const held = withinBudget(call, 25000, 15000, () => now);
    now = 24000;
    await expect(held('a', {})).resolves.toEqual({ retryable: false });
    expect(call).not.toHaveBeenCalled();
  });
});
