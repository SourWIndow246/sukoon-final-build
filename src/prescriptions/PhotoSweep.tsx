// Runs the clean-up of the signed-in account once its database is open.

import { useEffect } from 'react';

import { useAccountId, useDb } from '../db/DbProvider';
import { tidyOnOpen } from '../export/tidyOnOpen';

/**
 * Renders nothing. Below the database provider, it locks away or deletes stray prescription photos, and
 * clears old reports, camera leftovers and chats with nothing said (see tidyOnOpen).
 */
export function PhotoSweep() {
  const db = useDb();
  const accountId = useAccountId();
  useEffect(() => {
    void tidyOnOpen(db, accountId);
  }, [db, accountId]);
  return null;
}
