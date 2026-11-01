/** @jest-environment node */
// Which engine a check-in uses: the AI only when it is allowed, the build can reach Supabase and
// someone is signed in. Every other case is the practice chat, so the AI is never called.

import { AiEngine } from '../../src/ai/AiEngine';
import { getSupabase, readCachedUserId } from '../../src/auth/supabase';
import {
  chooseEngineKind,
  makeEngine,
  needsAiConsent,
  readAiChoice,
} from '../../src/chat/engineChoice';
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { setSetting } from '../../src/db/settings';
import { PracticeEngine } from '../../src/engine/PracticeEngine';
import { createTestDb } from '../db/testDb';

jest.mock('../../src/auth/supabase', () => ({ getSupabase: jest.fn(), readCachedUserId: jest.fn() }));
const supabase = jest.mocked(getSupabase);
const cachedUser = jest.mocked(readCachedUserId);

let db: OpenDb;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  supabase.mockReset().mockReturnValue(null);
  cachedUser.mockReset().mockResolvedValue(null);
});

afterEach(async () => {
  await db.close();
});

function signedIn() {
  supabase.mockReturnValue({} as ReturnType<typeof getSupabase>);
  cachedUser.mockResolvedValue('user-1');
}

describe('readAiChoice', () => {
  it('is unset until answered, then on or off', async () => {
    expect(await readAiChoice(db)).toBe('unset');
    await setSetting(db, 'aiChat', 'on');
    expect(await readAiChoice(db)).toBe('on');
    await setSetting(db, 'aiChat', 'off');
    expect(await readAiChoice(db)).toBe('off');
  });

  it('treats a value it does not know as unset', async () => {
    await setSetting(db, 'aiChat', 'maybe');
    expect(await readAiChoice(db)).toBe('unset');
  });
});

describe('chooseEngineKind', () => {
  it('is ai when allowed, with a Supabase client and a signed-in user', async () => {
    signedIn();
    await setSetting(db, 'aiChat', 'on');
    expect(await chooseEngineKind(db)).toBe('ai');
  });

  it.each(['off', 'unset'] as const)('is practice when the choice is %s, even when signed in', async (choice) => {
    signedIn();
    if (choice === 'off') await setSetting(db, 'aiChat', 'off');
    expect(await chooseEngineKind(db)).toBe('practice');
  });

  it('is practice with no Supabase client, whatever the setting', async () => {
    signedIn();
    supabase.mockReturnValue(null);
    await setSetting(db, 'aiChat', 'on');
    expect(await chooseEngineKind(db)).toBe('practice');
  });

  it('is practice with nobody signed in, whatever the setting', async () => {
    signedIn();
    cachedUser.mockResolvedValue(null);
    await setSetting(db, 'aiChat', 'on');
    expect(await chooseEngineKind(db)).toBe('practice');
  });
});

describe('needsAiConsent', () => {
  it('is true only when unanswered and the AI could be used', async () => {
    signedIn();
    expect(await needsAiConsent(db)).toBe(true);
  });

  it.each(['on', 'off'])('is false once the answer is %s', async (choice) => {
    signedIn();
    await setSetting(db, 'aiChat', choice);
    expect(await needsAiConsent(db)).toBe(false);
  });

  it('is false when the AI could not be used anyway: no client, or nobody signed in', async () => {
    expect(await needsAiConsent(db)).toBe(false);
    supabase.mockReturnValue({} as ReturnType<typeof getSupabase>);
    expect(await needsAiConsent(db)).toBe(false);
  });
});

describe('makeEngine', () => {
  it('makes the engine for the kind, a new one each time', () => {
    expect(makeEngine('ai')).toBeInstanceOf(AiEngine);
    expect(makeEngine('practice')).toBeInstanceOf(PracticeEngine);
    expect(makeEngine('ai')).not.toBe(makeEngine('ai'));
  });
});
