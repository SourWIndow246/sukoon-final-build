// What Sukoon clears up each time an account's database opens: things that were only needed for a
// moment, and were left behind because Android closed the app or the person went away.

import { deleteNothingSaid } from '../db/checkins';
import type { Db } from '../db/Db';
import { sweepPhotos, sweepPickerCache } from '../prescriptions/photos';
import { deleteOldReports } from './reportFiles';

/**
 * Lock away prescription photos that are still plain files and drop the ones nobody needs, delete
 * doctor reports and camera leftovers over an hour old, and remove chats that were opened with nothing
 * said. Never throws: each step does what it can, and the next opening tries again.
 */
export async function tidyOnOpen(db: Db, accountId: string, now: Date = new Date()): Promise<void> {
  sweepPickerCache(now);
  await sweepPhotos(db, accountId);
  await deleteOldReports(db, now);
  await deleteNothingSaid(db, now).catch(() => undefined);
}
