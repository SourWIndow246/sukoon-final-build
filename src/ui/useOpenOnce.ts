import { useCallback } from 'react';
import { useFocusEffect, useNavigation } from 'expo-router';

/** How long a second tap is ignored when the first one did not change the screen. */
export const OPEN_ONCE_MS = 700;

// One for the whole app, not one for each button: two tiles can be tapped in the same moment too.
let heldSince: number | null = null;

/**
 * Wrap whatever opens or leaves a screen: `once(() => router.push(…))`. The second tap of a double tap
 * is ignored, and so is any tap on a screen that is already on its way out. It lets go by itself, so a
 * push that did nothing never leaves the buttons dead. Never use it for Call 112.
 */
export function useOpenOnce(): (go: () => void) => void {
  const navigation = useNavigation();
  useFocusEffect(
    useCallback(() => {
      heldSince = null;
    }, []),
  );

  return useCallback(
    (go) => {
      const now = Date.now();
      const since = heldSince === null ? OPEN_ONCE_MS : now - heldSince;
      if (!navigation.isFocused() || (since >= 0 && since < OPEN_ONCE_MS)) return;
      heldSince = now;
      go();
    },
    [navigation],
  );
}
