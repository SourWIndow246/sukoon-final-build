// Tidies the signed-in account's prescription photo folder once its database is open.

import { useEffect } from 'react';

import { useAccountId, useDb } from '../db/DbProvider';
import { sweepPhotos } from './photos';

/** Renders nothing. Below the database provider, it seals photos kept as plain files and deletes those no prescription points to (see sweepPhotos). */
export function PhotoSweep() {
  const db = useDb();
  const accountId = useAccountId();
  useEffect(() => {
    void sweepPhotos(db, accountId);
  }, [db, accountId]);
  return null;
}
