// Motion helpers shared by the kit (spec section 7). Everything animates transform or opacity
// only, and every move snaps straight to its end state when the phone's "remove animations"
// setting is on.

import { useCallback } from 'react';
import {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { tokens, type SpringConfig } from '../theme/tokens';

/** Returns a function that gives a shared value its next target: a spring, or the end state at once. */
export function useSpringTo() {
  const reduced = useReducedMotion();
  return useCallback(
    (to: number, config: SpringConfig = tokens.motion.arrive) => (reduced ? to : withSpring(to, config)),
    [reduced],
  );
}

/** Like `useSpringTo`, for short fades: a timed move of `duration` ms, or the end state at once. */
export function useTimingTo() {
  const reduced = useReducedMotion();
  return useCallback(
    (to: number, duration: number = tokens.motion.base) => (reduced ? to : withTiming(to, { duration })),
    [reduced],
  );
}

/** Press feedback: a quick spring down to `motion.pressScale` while a finger is on, and back. */
export function usePressScale(disabled: boolean) {
  const scale: SharedValue<number> = useSharedValue(1);
  const springTo = useSpringTo();
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const onPressIn = useCallback(() => {
    if (!disabled) scale.value = springTo(tokens.motion.pressScale, tokens.motion.press);
  }, [disabled, scale, springTo]);
  const onPressOut = useCallback(() => {
    scale.value = springTo(1, tokens.motion.press);
  }, [scale, springTo]);

  return { style, onPressIn, onPressOut };
}
