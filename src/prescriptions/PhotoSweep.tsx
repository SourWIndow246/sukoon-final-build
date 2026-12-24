// Runs the clean-up of the signed-in account once its database is open, and goes back to a prescription
// that was being filled in when Android closed Sukoon.

import { useEffect } from 'react';
import { router } from 'expo-router';

import { useAccountId, useDb } from '../db/DbProvider';
import { tidyOnOpen } from '../export/tidyOnOpen';
import { recoverDraft } from './draft';

/**
 * Renders nothing. Below the database provider, it locks away or deletes stray prescription photos, and
 * clears old reports, camera leftovers and chats with nothing said (see tidyOnOpen). Then, if the camera
 * was open when Sukoon was closed, it opens the form again with the photo and everything typed.
 */
export function PhotoSweep() {
  const db = useDb();
  const accountId = useAccountId();
  useEffect(() => {
    let live = true;
    void (async () => {
      await tidyOnOpen(db, accountId);
      const draft = await recoverDraft(db, accountId);
      if (!live || draft === null) return;
      if (draft.editId === null) router.push('/prescription/new?draft=1');
      else router.push(`/prescription/edit?id=${encodeURIComponent(draft.editId)}&draft=1`);
    })();
    return () => {
      live = false;
    };
  }, [db, accountId]);
  return null;
}
