import { useEffect, useState } from 'react';

import { useDb } from '../db/DbProvider';
import { photoUri } from './photos';

/** What an Image needs to show the photo kept for `path`; null while it is being read, or with no photo. */
export function usePhotoUri(path: string | null): string | null {
  const db = useDb();
  const [shown, setShown] = useState<{ path: string; uri: string } | null>(null);

  useEffect(() => {
    if (path === null) return;
    let current = true;
    photoUri(db, path)
      .catch(() => path)
      .then((uri) => {
        if (current) setShown({ path, uri });
      });
    return () => {
      current = false;
    };
  }, [db, path]);

  return shown !== null && shown.path === path ? shown.uri : null;
}
