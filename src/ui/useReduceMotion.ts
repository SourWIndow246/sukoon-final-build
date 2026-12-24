import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

// What the phone last said about "remove animations" while Sukoon was open; null until it changes.
let changedTo: boolean | null = null;
let watching = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  // One listener on the phone for the whole app, for as long as it runs. React Native also checks
  // again each time the app comes back to the front, and reports a difference the same way.
  if (!watching) {
    watching = true;
    AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) => {
      changedTo = reduced;
      listeners.forEach((tell) => tell());
    });
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => changedTo;

/**
 * Whether to hold still. Reanimated reads the phone's setting once, when the app starts; this
 * follows it when the person changes it while Sukoon is open. Use it instead of `useReducedMotion`.
 */
export function useReduceMotion(): boolean {
  const atStart = useReducedMotion();
  return useSyncExternalStore(subscribe, read) ?? atStart;
}
