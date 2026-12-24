import { useCallback, useRef, useState } from 'react';

import { useDb } from '../db/DbProvider';
import { useFocusLoad } from '../ui/useFocusLoad';
import { HISTORY_PAGE, loadHistory, pageHistory, type HistoryData, type HistoryFilter, type HistoryPage } from './loadHistory';

/** Pages read after the first one. They belong to one read of the list and go with it. */
type Older = HistoryPage & { of: HistoryData };

export type History = {
  /** The list as far as it has been read, or null until the first read. */
  data: HistoryData | null;
  error: boolean;
  loading: boolean;
  /** Read again, as far down as the person has got. */
  reload: () => void;
  /** Read the next page, if there is one and it is not being read already. */
  loadOlder: () => void;
  loadingOlder: boolean;
  /** The last try at older ones failed. */
  olderFailed: boolean;
};

/** The History list for this filter, read again each time the tab comes back into view. */
export function useHistory({ memberId, light }: HistoryFilter): History {
  const db = useDb();
  // How far down this list has been read, so coming back to it or deleting a row does not cut it short.
  const depth = useRef({ list: '', count: HISTORY_PAGE });
  const list = JSON.stringify([memberId, light]);

  const first = useFocusLoad(() => {
    if (depth.current.list !== list) depth.current = { list, count: HISTORY_PAGE };
    return loadHistory(db, { memberId, light }, depth.current.count);
  }, [db, memberId, light]);

  const [older, setOlder] = useState<Older | null>(null);
  const [failedFor, setFailedFor] = useState<HistoryData | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const running = useRef(false);
  // The read that is on the screen now: a page that comes back for another one is dropped.
  const current = useRef<HistoryData | null>(null);
  current.current = first.data;

  const base = first.data;
  const more = older !== null && older.of === base ? older : null;
  const next = more === null ? (base?.next ?? null) : more.next;

  const loadOlder = useCallback(() => {
    if (base === null || next === null || running.current) return;
    running.current = true;
    setLoadingOlder(true);
    setFailedFor(null);
    pageHistory(db, base, HISTORY_PAGE, next)
      .then((page) => {
        if (current.current !== base) return;
        depth.current.count += HISTORY_PAGE;
        setOlder({ of: base, items: [...(more?.items ?? []), ...page.items], next: page.next });
      })
      .catch(() => setFailedFor(base))
      .finally(() => {
        running.current = false;
        setLoadingOlder(false);
      });
  }, [db, base, next, more]);

  return {
    data: base === null || more === null ? base : { ...base, items: [...base.items, ...more.items], next: more.next },
    error: first.error,
    loading: first.loading,
    reload: first.reload,
    loadOlder,
    loadingOlder,
    olderFailed: failedFor !== null && failedFor === base,
  };
}
