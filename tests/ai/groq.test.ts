// Groq is asked first, on its free tier, and Gemini only when Groq cannot answer. These are the pure
// parts: which Groq model, how a Gemini request becomes a Groq one, and how Groq's answer comes back.

import {
  DEFAULT_GROQ_CHAT_MODEL,
  DEFAULT_GROQ_VISION_MODEL,
  askGroq,
  groqBody,
  groqHttpFailure,
  groqModel,
  groqText,
  modelTargets,
  toJsonSchema,
} from '../../supabase/functions/_shared/groq';
import { RESPONSE_SCHEMA, geminiBody } from '../../supabase/functions/_shared/careChat';
import { rxGeminiBody } from '../../supabase/functions/_shared/readPrescription';

describe('groqModel', () => {
  it('uses the given default when the setting is unset or blank', () => {
    expect(groqModel(undefined, DEFAULT_GROQ_CHAT_MODEL)).toBe(DEFAULT_GROQ_CHAT_MODEL);
    expect(groqModel('  ', DEFAULT_GROQ_VISION_MODEL)).toBe(DEFAULT_GROQ_VISION_MODEL);
  });

  it('takes a model from the setting, and "none" turns Groq off', () => {
    expect(groqModel(' some/model ', DEFAULT_GROQ_CHAT_MODEL)).toBe('some/model');
    expect(groqModel('None', DEFAULT_GROQ_CHAT_MODEL)).toBeNull();
  });
});

describe('modelTargets', () => {
  it('asks Groq first, then the Gemini models in order', () => {
    expect(modelTargets('g/one', ['gem-a', 'gem-b'])).toEqual([
      { provider: 'groq', model: 'g/one' },
      { provider: 'gemini', model: 'gem-a' },
      { provider: 'gemini', model: 'gem-b' },
    ]);
  });

  it('leaves out whichever provider has no key or model', () => {
    expect(modelTargets(null, ['gem-a'])).toEqual([{ provider: 'gemini', model: 'gem-a' }]);
    expect(modelTargets('g/one', [])).toEqual([{ provider: 'groq', model: 'g/one' }]);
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
    expect(body.messages.slice(1).map((m: any) => m.role)).toEqual(['user', 'assistant', 'user']);
    expect(body.messages[1].content).toBe(gemini.contents[0].parts[0].text);
    expect(body.messages[3].content).toBe('Headache since morning');
    expect(body.response_format).toEqual({
      type: 'json_schema',
      json_schema: { name: 'reply', strict: true, schema: toJsonSchema(RESPONSE_SCHEMA) },
    });
    expect(body).not.toHaveProperty('stream');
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

describe('askGroq', () => {
  const realFetch = global.fetch;
  const gemini = geminiBody(CHAT_REQUEST as any);
  let errors: jest.SpyInstance;

  beforeEach(() => {
    errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    global.fetch = realFetch;
    errors.mockRestore();
  });

  function respond(status: number, body: unknown) {
    const fetchMock = jest.fn(async () => new Response(JSON.stringify(body), { status }));
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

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

    expect(await askGroq('test-key', 'g/one', gemini, 5000)).toEqual({ retryable: false, busy: true });
    const logged = errors.mock.calls.map((c) => String(c[0])).join('\n');
    expect(logged).toBe('groq g/one 400 json_validate_failed');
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

    expect(await askGroq('k', 'g/one', gemini, 5000)).toEqual({ retryable: false, busy: true });
    const logged = errors.mock.calls.map((c) => String(c[0])).join('\n');
    expect(logged).toBe('groq g/one 400 json_validate_failed');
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
