// Motion helpers shared by the kit (spec section 7). Everything animates transform or opacity
// only, and every move snaps straight to its end state when the phone's "remove animations"
// setting is on.

import { useCallback, useEffect } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { tokens, type SpringConfig } from '../theme/tokens';

/**
 * Returns a function that gives a shared value its next target: a spring, or the end state at
 * once. An optional `delayMs` holds the spring back; it is skipped along with the spring.
 */
export function useSpringTo() {
  const reduced = useReducedMotion();
  return useCallback(
    (to: number, config: SpringConfig = tokens.motion.arrive, delayMs = 0) => {
      if (reduced) return to;
      return delayMs > 0 ? withDelay(delayMs, withSpring(to, config)) : withSpring(to, config);
    },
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

/**
 * Returns a function that gives a dial needle its next angle: a sweep of `motion.meter` that eases
 * in and out, so the needle picks up gently and settles without a jolt, or the end angle at once.
 * An optional `delayMs` holds the sweep back; it is skipped along with the sweep.
 */
export function useSweepTo() {
  const reduced = useReducedMotion();
  return useCallback(
    (to: number, delayMs = 0) => {
      if (reduced) return to;
      const sweep = withTiming(to, { duration: tokens.motion.meter, easing: Easing.inOut(Easing.cubic) });
      return delayMs > 0 ? withDelay(delayMs, sweep) : sweep;
    },
    [reduced],
  );
}

/**
 * Returns a function that gives a shared value a pulse: it swells from 1 to `peak` and settles back,
 * `times` over, each swell and settle taking `motion.base`. With reduce motion it stays at 1.
 */
export function usePulse() {
  const reduced = useReducedMotion();
  return useCallback(
    (times: number, peak: number) => {
      if (reduced) return 1;
      const swell = withSequence(
        withTiming(peak, { duration: tokens.motion.base }),
        withTiming(1, { duration: tokens.motion.base }),
      );
      return withRepeat(swell, times);
    },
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

// How far a tile starts below its place, and how many tiles in a row are staggered before the
// rest arrive together, so a long list never keeps its lower tiles waiting.
const RISE = tokens.space[3];
const MAX_STAGGERED = 8;

/**
 * Entrance for the `index`th item of a group: it rises from `RISE` below its place while fading
 * in, starting `motion.stagger` ms after the one before it. A group that has to wait for something
 * else (a needle that is still sweeping) passes `afterMs`, which holds the whole group back by that
 * much. Spread the returned style onto an `Animated.View`.
 */
export function useRiseIn(index: number, afterMs = 0) {
  const progress: SharedValue<number> = useSharedValue(0);
  const springTo = useSpringTo();

  useEffect(() => {
    progress.value = springTo(
      1,
      tokens.motion.arrive,
      afterMs + Math.min(index, MAX_STAGGERED) * tokens.motion.stagger,
    );
  }, [index, afterMs, progress, springTo]);

  return useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * RISE }],
  }));
}
