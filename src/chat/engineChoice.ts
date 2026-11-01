// Which engine runs a check-in. The smart (AI) chat is used only when the person has allowed it, the
// build can reach Supabase and someone is signed in; in every other case the practice chat runs and
// the AI is never called. An unset choice counts as not allowed.

import { AiEngine } from '../ai/AiEngine';
import { getSupabase, readCachedUserId } from '../auth/supabase';
import type { Db } from '../db/Db';
import { getSetting } from '../db/settings';
import type { CareEngine } from '../engine/CareEngine';
import { PracticeEngine } from '../engine/PracticeEngine';

export type EngineKind = 'practice' | 'ai';

/** What the person chose for the smart chat: `unset` until they have answered. */
export async function readAiChoice(db: Db): Promise<'on' | 'off' | 'unset'> {
  const saved = await getSetting(db, 'aiChat');
  return saved === 'on' || saved === 'off' ? saved : 'unset';
}

/** Whether this build and this phone could reach the AI at all: a Supabase client and a signed-in user. */
export async function aiReachable(): Promise<boolean> {
  return getSupabase() !== null && (await readCachedUserId()) !== null;
}

/** The engine for a new check-in: AI only when it is allowed and reachable. */
export async function chooseEngineKind(db: Db): Promise<EngineKind> {
  if ((await readAiChoice(db)) !== 'on') return 'practice';
  return (await aiReachable()) ? 'ai' : 'practice';
}

/** True when the person has not been asked yet and the AI could be used, so the question comes first. */
export async function needsAiConsent(db: Db): Promise<boolean> {
  if ((await readAiChoice(db)) !== 'unset') return false;
  return aiReachable();
}

/** A fresh engine for one check-in. */
export function makeEngine(kind: EngineKind): CareEngine {
  return kind === 'ai' ? new AiEngine() : new PracticeEngine();
}
