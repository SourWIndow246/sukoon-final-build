// Read something when a screen comes into view, and again every time it comes back, so what was
// changed on another screen shows on return. An answer that arrives after the person has left the
// screen (or after a newer read began) is dropped, and a failed refresh keeps what was last read.

import { useCallback, useState, type DependencyList } from 'react';
import { useFocusEffect } from 'expo-router';

export type FocusLoad<T> = {
  /** The last good read, or null until the first one succeeds. */
  data: T | null;
  /** True when the most recent finished read failed. Cleared by the next one that works. */
  error: boolean;
  /** True while a read is running, including a refresh that already has data to show. */
  loading: boolean;
  /** Read again now. Does nothing visible while the screen is out of view; it reads on return anyway. */
  reload: () => void;
};

/**
 * Runs `load` each time the screen gains focus, and again when anything in `deps` changes (list
 * everything `load` reads from, as for `useEffect`).
 */
export function useFocusLoad<T>(load: () => Promise<T>, deps: DependencyList): FocusLoad<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  // Bumped by `reload` so the focus effect runs again, cancelling the read before it.
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    // The caller's `deps` decide when this is a new read (as with `useEffect`), and `attempt` is
    // `reload`'s way to ask for one, so `load` itself is not a dependency: a new function each render
    // must not start a new read.
    useCallback(() => {
      // Cleared when the screen loses focus, unmounts, or a newer read starts.
      let live = true;
      setLoading(true);
      // A loader that throws before it returns a promise is a failed read like any other.
      new Promise<T>((resolve) => resolve(load())).then(
        (next) => {
          if (!live) return;
          setData(next);
          setError(false);
          setLoading(false);
        },
        () => {
          if (!live) return;
          setError(true);
          setLoading(false);
        },
      );
      return () => {
        live = false;
      };
    }, [...deps, attempt]),
  );

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { data, error, loading, reload };
}
