// Groq is asked first, on its free tier, and Gemini only when Groq cannot answer. These are the pure
// parts: which Groq model, how a Gemini request becomes a Groq one, and how Groq's answer comes back.

import {
  DEFAULT_GROQ_CHAT_FALLBACK_MODELS,
  DEFAULT_GROQ_CHAT_MODEL,
  DEFAULT_GROQ_VISION_FALLBACK_MODELS,
  DEFAULT_GROQ_VISION_MODEL,
  askGroq,
  groqBody,
  groqHttpFailure,
  groqModels,
  groqText,
  modelTargets,
  toJsonSchema,
  usageNote,
} from '../../supabase/functions/_shared/groq';
import { askModels } from '../../supabase/functions/_shared/gemini';
import { RESPONSE_SCHEMA, geminiBody } from '../../supabase/functions/_shared/careChat';
import { rxGeminiBody } from '../../supabase/functions/_shared/readPrescription';

describe('groqModels', () => {
  const chat = (main?: string, fallbacks?: string) =>
    groqModels(main, fallbacks, DEFAULT_GROQ_CHAT_MODEL, DEFAULT_GROQ_CHAT_FALLBACK_MODELS);

  it('asks the big chat model first and the small one when it is busy, each with its own free limit', () => {
    expect(DEFAULT_GROQ_CHAT_MODEL).toBe('openai/gpt-oss-120b');
    expect(DEFAULT_GROQ_CHAT_FALLBACK_MODELS).toEqual(['openai/gpt-oss-20b']);
    expect(chat()).toEqual(['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
    expect(chat('  ', '')).toEqual(['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
  });

  it('has no second model for photos, since Groq has only one that reads them', () => {
    expect(DEFAULT_GROQ_VISION_FALLBACK_MODELS).toEqual([]);
    expect(groqModels(undefined, undefined, DEFAULT_GROQ_VISION_MODEL, DEFAULT_GROQ_VISION_FALLBACK_MODELS)).toEqual([
      DEFAULT_GROQ_VISION_MODEL,
    ]);
  });

  it('takes the models from the settings, without blanks or repeats', () => {
    expect(chat(' some/model ')).toEqual(['some/model', 'openai/gpt-oss-20b']);
    expect(chat('a/one', ' b/two , ,a/one, c/three ')).toEqual(['a/one', 'b/two', 'c/three']);
  });

  it('turns the fallbacks off with "none", and all of Groq off with "none" as the main model', () => {
    expect(chat(undefined, 'None')).toEqual(['openai/gpt-oss-120b']);
    expect(chat('none')).toEqual([]);
    expect(chat('NONE', 'b/two')).toEqual([]);
  });
});

describe('modelTargets', () => {
  it('asks the Groq models first, then the Gemini models, in order', () => {
    expect(modelTargets(['g/one', 'g/two'], ['gem-a', 'gem-b'])).toEqual([
      { provider: 'groq', model: 'g/one' },
      { provider: 'groq', model: 'g/two' },
      { provider: 'gemini', model: 'gem-a' },
      { provider: 'gemini', model: 'gem-b' },
    ]);
  });

  it('leaves out whichever provider has no key or model', () => {
    expect(modelTargets([], ['gem-a'])).toEqual([{ provider: 'gemini', model: 'gem-a' }]);
    expect(modelTargets(['g/one'], [])).toEqual([{ provider: 'groq', model: 'g/one' }]);
  });
});

describe('toJsonSchema', () => {
  it('turns Gemini\'s schema into a strict JSON schema: lower-case types, every field required, no extras', () => {
    expect(
      toJsonSchema({
        type: 'OBJECT',
        properties: { a: { type: 'STRING', enum: ['x', 'y'] }, b: { type: 'ARRAY', items: { type: 'BOOLEAN' } } },
        required: ['a', 'b'],
      }),
    ).toEqual({
      type: 'object',
      properties: { a: { type: 'string', enum: ['x', 'y'] }, b: { type: 'array', items: { type: 'boolean' } } },
      required: ['a', 'b'],
      additionalProperties: false,
    });
  });

  it('makes a field Gemini may leave out one that can be null, since strict mode needs every field', () => {
    const schema = toJsonSchema(RESPONSE_SCHEMA) as {
      properties: Record<string, any>;
      required: string[];
    };
    expect(schema.required.sort()).toEqual(['done', 'message', 'options', 'result']);
    expect(schema.properties.result.anyOf).toHaveLength(2);
    expect(schema.properties.result.anyOf[1]).toEqual({ type: 'null' });
    expect(schema.properties.result.anyOf[0].additionalProperties).toBe(false);
    expect(schema.properties.result.anyOf[0].properties.light).toEqual({
      type: 'string',
      enum: ['green', 'yellow', 'red'],
    });
  });
});

const CHAT_REQUEST = {
  lang: 'en' as const,
  profile: {
    relation: 'Papa',
    age: 64,
    gender: 'male',
    kind: 'adult',
    conditions: ['diabetes'],
    allergies: [],
    medicines: [],
    familyFlags: [],
  },
  transcript: [
    { role: 'assistant' as const, text: 'What is bothering Papa today?' },
    { role: 'user' as const, text: 'Headache since morning' },
  ],
};

describe('groqBody', () => {
  it('sends the same instruction, context and conversation as chat messages, with the reply shape enforced', () => {
    const gemini = geminiBody(CHAT_REQUEST as any) as any;
    const body = groqBody(gemini, 'openai/gpt-oss-120b') as any;

    expect(body.model).toBe('openai/gpt-oss-120b');
    expect(body.temperature).toBe(1);
    expect(body.messages[0]).toEqual({ role: 'system', content: gemini.systemInstruction.parts[0].text });
    expect(body.messages.slice(1).map((m: any) => m.role)).toEqual(['user', 'assistant', 'user', 'user']);
    expect(body.messages[1].content).toBe(gemini.contents[0].parts[0].text);
    expect(body.messages[3].content).toBe('Headache since morning');
    // The person's only message is the complaint, which is not an answer.
    expect(body.messages[4].content).toBe('Note from the app (information only): Answers so far: 0');
    expect(body.response_format).toEqual({
      type: 'json_schema',
      json_schema: { name: 'reply', strict: true, schema: toJsonSchema(RESPONSE_SCHEMA) },
    });
    expect(body).not.toHaveProperty('stream');
  });

  it('starts the next turn with the same messages, so Groq serves them from its cache', () => {
    const next = {
      ...CHAT_REQUEST,
      transcript: [
        ...CHAT_REQUEST.transcript,
        { role: 'assistant' as const, text: 'Any fever?' },
        { role: 'user' as const, text: 'No' },
      ],
    };
    const now = groqBody(geminiBody(CHAT_REQUEST as any), 'openai/gpt-oss-120b') as any;
    const later = groqBody(geminiBody(next as any), 'openai/gpt-oss-120b') as any;
    expect(later.messages.slice(0, now.messages.length - 1)).toEqual(now.messages.slice(0, -1));
    expect(later.response_format).toEqual(now.response_format);
  });

  it('sends no reply cap, since Groq is reported to count a cap against the minute\'s free tokens at once', () => {
    expect(groqBody(geminiBody(CHAT_REQUEST as any), 'openai/gpt-oss-120b')).not.toHaveProperty('max_completion_tokens');
    expect(groqBody(geminiBody(CHAT_REQUEST as any), 'openai/gpt-oss-120b')).not.toHaveProperty('max_tokens');
    expect(groqBody(rxGeminiBody({ mimeType: 'image/jpeg', data: 'QUJD' }), 'qwen/qwen3.8-27b')).not.toHaveProperty(
      'max_completion_tokens',
    );
  });

  it('holds the small chat model to the exact reply shape too', () => {
    const body = groqBody(geminiBody(CHAT_REQUEST as any), 'openai/gpt-oss-20b') as any;
    expect(body.response_format.type).toBe('json_schema');
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(body.reasoning_effort).toBe('low');
  });

  it('sends the prescription photo as a data URL next to the text', () => {
    const body = groqBody(rxGeminiBody({ mimeType: 'image/jpeg', data: 'QUJD' }), 'g/vision') as any;

    expect(body.temperature).toBe(0);
    expect(body.messages[1]).toEqual({
      role: 'user',
      content: [
        { type: 'text', text: 'Read this prescription.' },
        { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,QUJD' } },
      ],
    });
  });

  it('asks other models for plain JSON, since Groq enforces the exact shape only on GPT-OSS', () => {
    const body = groqBody(rxGeminiBody({ mimeType: 'image/jpeg', data: 'QUJD' }), 'qwen/qwen3.8-27b') as any;
    expect(body.response_format).toEqual({ type: 'json_object' });
    // Plain JSON mode needs the word JSON in the instruction, and the instruction names every field.
    expect(body.messages[0].content).toMatch(/JSON/);
    expect(body.messages[0].content).toMatch(/doctor:[\s\S]*visitDate:[\s\S]*medicines:/);
  });

  it('keeps the reasoning short on the GPT-OSS models, so a reply comes quickly', () => {
    const gemini = geminiBody(CHAT_REQUEST as any);
    expect((groqBody(gemini, 'openai/gpt-oss-120b') as any).reasoning_effort).toBe('low');
    expect(groqBody(gemini, 'qwen/qwen3.8-27b')).not.toHaveProperty('reasoning_effort');
  });
});

describe('groqText', () => {
  const reply = (content: unknown) => ({ choices: [{ message: { content } }] });

  it('gives back the JSON answer, leaving out the fields that came back null', () => {
    const text = groqText(reply('{"message":"Since when?","options":["Today"],"done":false,"result":null}'));
    expect(JSON.parse(text as string)).toEqual({ message: 'Since when?', options: ['Today'], done: false });
  });

  it('keeps a full result as it came', () => {
    const answer = { message: 'Rest now.', options: [], done: true, result: { light: 'yellow', reasons: ['a'] } };
    expect(JSON.parse(groqText(reply(JSON.stringify(answer))) as string)).toEqual(answer);
  });

  it('passes on text that is not JSON, for the usual checks to turn down', () => {
    expect(groqText(reply('not json'))).toBe('not json');
  });

  it('gives nothing for an empty or missing answer', () => {
    expect(groqText(reply(''))).toBeNull();
    expect(groqText(reply(null))).toBeNull();
    expect(groqText({ choices: [] })).toBeNull();
    expect(groqText(null)).toBeNull();
  });
});

describe('groqHttpFailure', () => {
  it('moves on to Gemini after any error from Groq, a different service that may still answer', () => {
    expect(groqHttpFailure(429)).toEqual({ retryable: true, busy: true });
    expect(groqHttpFailure(503)).toEqual({ retryable: true, busy: true });
    expect(groqHttpFailure(400)).toEqual({ retryable: false, busy: true });
    expect(groqHttpFailure(401)).toEqual({ retryable: false, busy: true });
  });
});

describe('usageNote', () => {
  const usage = { prompt_tokens: 1480, completion_tokens: 342, prompt_tokens_details: { cached_tokens: 1280 } };
  const limits = new Headers({ 'x-ratelimit-remaining-requests': '870', 'x-ratelimit-remaining-tokens': '6100' });

  it('gives the token counts and what is left of the free limit', () => {
    expect(usageNote({ usage }, limits)).toBe(
      ' in=1480 cached=1280 out=342 requests_left_today=870 tokens_left_this_minute=6100',
    );
  });

  it('adds the thinking tokens when Groq gives them', () => {
    expect(usageNote({ usage: { ...usage, completion_tokens_details: { reasoning_tokens: 210 } } })).toBe(
      ' in=1480 cached=1280 out=342 reasoning=210',
    );
  });

  it('leaves out the cached count when Groq does not give one', () => {
    expect(usageNote({ usage: { prompt_tokens: 900, completion_tokens: 120 } })).toBe(' in=900 out=120');
  });

  it('keeps only whole numbers, so nothing else can reach the logs', () => {
    const odd = {
      usage: { prompt_tokens: '12', completion_tokens: -1, prompt_tokens_details: { cached_tokens: 1.5 } },
    };
    const oddLimits = new Headers({ 'x-ratelimit-remaining-requests': 'Papa', 'x-ratelimit-remaining-tokens': '' });
    expect(usageNote(odd, oddLimits)).toBe('');
    expect(usageNote(null)).toBe('');
    expect(usageNote({})).toBe('');
  });
});

describe('askGroq', () => {
  const realFetch = global.fetch;
  const gemini = geminiBody(CHAT_REQUEST as any);
  let errors: jest.SpyInstance;

  beforeEach(() => {
    errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    global.fetch = realFetch;
    jest.restoreAllMocks();
  });

  function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
    const fetchMock = jest.fn(async () => new Response(JSON.stringify(body), { status, headers }));
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  it('logs the token counts and what is left of the free limit, and never the answer', async () => {
    respond(
      200,
      {
        choices: [{ message: { content: '{"message":"Papa, since when?","options":[],"done":false}' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 1480, completion_tokens: 342, prompt_tokens_details: { cached_tokens: 1280 } },
      },
      { 'x-ratelimit-remaining-requests': '870', 'x-ratelimit-remaining-tokens': '6100' },
    );
    const logs = jest.spyOn(console, 'log').mockImplementation(() => undefined);

    await askGroq('k', 'g/one', gemini, 5000);

    expect(logs.mock.calls).toEqual([
      ['groq g/one ok in=1480 cached=1280 out=342 requests_left_today=870 tokens_left_this_minute=6100'],
    ]);
    logs.mockRestore();
  });

  it('passes no half answer on when the model stopped at its length limit, and stops there like a timeout', async () => {
    // A cut-off answer took a whole long reply's time, so no other model is asked in that wait.
    respond(200, {
      choices: [{ message: { content: '{"message":"Papa ko' }, finish_reason: 'length' }],
      usage: { prompt_tokens: 1500, completion_tokens: 30000 },
    });

    expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({ retryable: true });
    const logged = errors.mock.calls.map((c) => String(c[0])).join('\n');
    expect(logged).toBe('groq g/one cut off in=1500 out=30000');
  });

  it('logs the token counts of an empty answer too, since it still used the free limit', async () => {
    respond(200, { choices: [{ message: { content: '' } }], usage: { prompt_tokens: 900, completion_tokens: 50 } });

    expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({ retryable: true, busy: true });
    const logged = errors.mock.calls.map((c) => String(c[0])).join('\n');
    expect(logged).toBe('groq g/one empty in=900 out=50');
  });

  it('logs which free limit ran out and when Groq says to ask again, and moves on', async () => {
    respond(
      429,
      { error: { code: 'rate_limit_exceeded', type: 'tokens', message: 'Rate limit reached in organization org_123' } },
      { 'retry-after': '37' },
    );

    expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({ retryable: true, busy: true });
    const logged = errors.mock.calls.map((c) => String(c[0])).join('\n');
    expect(logged).toBe('groq g/one 429 rate_limit_exceeded limit=tokens retry_after=37s');
    expect(logged).not.toContain('org_123');
  });

  it('asks the small model at once when the big one has used its free limit', async () => {
    const answer = { choices: [{ message: { content: '{"message":"Since when?","options":[],"done":false}' } }] };
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 'rate_limit_exceeded' } }), { status: 429 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(answer), { status: 200 }));
    global.fetch = fetchMock as unknown as typeof fetch;
    const logs = jest.spyOn(console, 'log').mockImplementation(() => undefined);

    const reply = await askModels(
      (model: string, body: object, timeoutMs?: number) => askGroq('k', model, body, timeoutMs ?? 5000),
      groqModels(undefined, undefined, DEFAULT_GROQ_CHAT_MODEL, DEFAULT_GROQ_CHAT_FALLBACK_MODELS),
      gemini,
      5000,
    );

    expect(reply).toEqual({ text: '{"message":"Since when?","options":[],"done":false}', by: 1 });
    const asked = fetchMock.mock.calls.map((c) => JSON.parse((c[1] as RequestInit).body as string).model);
    expect(asked).toEqual(['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
    logs.mockRestore();
  });

  it('posts the chat request with the key and gives back the answer', async () => {
    const fetchMock = respond(200, { choices: [{ message: { content: '{"message":"Hi","options":[],"done":false,"result":null}' } }] });

    const logs = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const reply = await askGroq('test-key', 'g/one', gemini, 5000);

    expect(reply).toEqual({ text: '{"message":"Hi","options":[],"done":false}' });
    expect(logs.mock.calls).toEqual([['groq g/one ok']]);
    logs.mockRestore();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer test-key');
    expect(JSON.parse(init.body as string).model).toBe('g/one');
  });

  it('logs only the status and Groq\'s short code, never its message, and moves on', async () => {
    respond(400, { error: { code: 'json_validate_failed', message: 'model wrote: Papa has a headache' } });

    expect(await askGroq('test-key', 'g/one', gemini, 5000)).toEqual({ retryable: true, busy: true });
    const logged = errors.mock.calls.map((c) => String(c[0])).join('\n');
    expect(logged).toBe('groq g/one 400 json_validate_failed\ngroq g/one 400 json_validate_failed');
    expect(logged).not.toContain('Papa');
  });

  it('keeps an answer Groq turned down for its shape when it is still JSON, for the usual checks to judge', async () => {
    const logs = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    respond(400, {
      error: {
        code: 'json_validate_failed',
        message: 'Generated JSON does not match the expected schema.',
        failed_generation: '{"message":"Since when?","options":["Today"],"done":false,"result":null,"extra":1}',
      },
    });

    const reply = await askGroq('k', 'g/one', gemini, 5000);

    expect(reply).toEqual({ text: '{"message":"Since when?","options":["Today"],"done":false,"extra":1}' });
    expect(logs.mock.calls).toEqual([['groq g/one ok (shape not checked by Groq)']]);
    expect(errors).not.toHaveBeenCalled();
    logs.mockRestore();
  });

  it('moves on when the turned-down answer is not JSON at all', async () => {
    respond(400, { error: { code: 'json_validate_failed', failed_generation: 'Papa has a headache' } });

    expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({ retryable: true, busy: true });
    expect(errors.mock.calls.join('\n')).not.toContain('Papa');
  });

  describe('a badly written answer', () => {
    const good = { choices: [{ message: { content: '{"message":"Since when?","options":[],"done":false}' } }] };
    const bad = (code: string) => ({ error: { code, failed_generation: 'not json' } });
    // Answers with each [status, body] in turn, then with nothing more.
    function respondInTurn(...replies: [number, unknown][]) {
      const fetchMock = jest.fn(async () => {
        const next = replies.shift();
        if (!next) throw new Error('asked once too often');
        return new Response(JSON.stringify(next[1]), { status: next[0] });
      });
      global.fetch = fetchMock as unknown as typeof fetch;
      return fetchMock;
    }

    beforeEach(() => {
      jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    it.each(['json_validate_failed', 'tool_use_failed'])('asks the same model once more after %s', async (code) => {
      const fetchMock = respondInTurn([400, bad(code)], [200, good]);
      expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({
        text: '{"message":"Since when?","options":[],"done":false}',
      });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('asks twice at most, then moves on and says that asking again can help', async () => {
      const fetchMock = respondInTurn([400, bad('tool_use_failed')], [400, bad('json_validate_failed')]);
      expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({ retryable: true, busy: true });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('passes on what the second try ran into', async () => {
      respondInTurn([400, bad('json_validate_failed')], [429, { error: { type: 'tokens' } }]);
      expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({ retryable: true, busy: true });
    });

    it('does not start a second try with next to no time left', async () => {
      const fetchMock = respondInTurn([400, bad('json_validate_failed')]);
      expect(await askGroq('k', 'g/one', gemini, 1500)).toEqual({ retryable: true, busy: true });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('asks once only when the request itself was refused', async () => {
      const fetchMock = respondInTurn([400, { error: { code: 'invalid_request' } }]);
      expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({ retryable: false, busy: true });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const answer = '{"message":"Since when?","options":[],"done":false,"result":null}';
    it.each([
      ['in a code fence', '```json\n' + answer + '\n```'],
      ['after some other words', 'Here it is: ' + answer],
      ['handed to a tool', '{"name":"json","arguments":' + answer + '}'],
      ['handed to a tool as text', JSON.stringify({ name: 'json', arguments: answer })],
    ])('reads the answer when it is there all the same: %s', async (_label, failed_generation) => {
      const fetchMock = respondInTurn([400, { error: { code: 'tool_use_failed', failed_generation } }]);
      expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({
        text: '{"message":"Since when?","options":[],"done":false}',
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it.each(['{}', '{"name":"json","arguments":{}}', '{"message":"Since wh', '[1]', ''])(
      'does not take %j for an answer',
      async (failed_generation) => {
        const fetchMock = respondInTurn([400, { error: { code: 'json_validate_failed', failed_generation } }], [200, good]);
        await askGroq('k', 'g/one', gemini, 5000);
        expect(fetchMock).toHaveBeenCalledTimes(2);
      },
    );
  });

  it('moves on when the answer is empty or the request fails', async () => {
    respond(200, { choices: [{ message: { content: '' } }] });
    expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({ retryable: true, busy: true });

    global.fetch = jest.fn(async () => {
      throw new TypeError('network down');
    }) as unknown as typeof fetch;
    expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({ retryable: true, busy: true });
  });

  it('does not move on after a timeout, which has used up the wait', async () => {
    global.fetch = jest.fn(async () => {
      throw Object.assign(new Error('timed out'), { name: 'TimeoutError' });
    }) as unknown as typeof fetch;
    expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({ retryable: true });
  });
});
