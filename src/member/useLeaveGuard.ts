import { useCallback, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { useFocusEffect } from 'expo-router';

type LeaveGuard = {
  /** The question "Leave without saving?" is open. */
  asking: boolean;
  /** For the Close button: leaves at once when nothing was changed, and asks first when something was. */
  tryLeave: () => void;
  /** "Keep editing". */
  stay: () => void;
};

/**
 * Asks before a form with something typed in it is left. The phone's Back button and the form's Close
 * button both come through here. `stepBack` may use up a Back first, to go to an earlier step.
 */
export function useLeaveGuard(changed: () => boolean, leave: () => void, stepBack?: () => boolean): LeaveGuard {
  const [asking, setAsking] = useState(false);

  const tryLeave = useCallback(() => {
    if (changed()) setAsking(true);
    else leave();
  }, [changed, leave]);

  // The latest of each, so the phone's Back is listened to once and not again with every letter typed.
  const latest = useRef({ tryLeave, stepBack });
  latest.current = { tryLeave, stepBack };
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        if (latest.current.stepBack?.() !== true) latest.current.tryLeave();
        return true;
      });
      return () => listener.remove();
    }, []),
  );

  return { asking, tryLeave, stay: useCallback(() => setAsking(false), []) };
}
