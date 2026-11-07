// The first time voice typing is used, the person is told once that it goes through Google.

import type { Db } from '../db/Db';
import { getSetting, setSetting } from '../db/settings';

/** True the first time (and remembered); true too if that cannot be read, so the line is never skipped by mistake. */
export async function firstVoiceUse(db: Db): Promise<boolean> {
  try {
    if ((await getSetting(db, 'voiceNoticeShown')) === 'on') return false;
    await setSetting(db, 'voiceNoticeShown', 'on');
  } catch {
    // Saying it once more is better than not saying it.
  }
  return true;
}
