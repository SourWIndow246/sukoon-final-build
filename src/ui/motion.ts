// Motion helpers shared by the kit (the Motion part of the banyan spec). Everything animates
// transform or opacity only, and every move snaps straight to its end state when the phone's
// "remove animations" setting is on.

import { useCallback, useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type EasingFunction,
  type EasingFunctionFactory,
  type SharedValue,
} from 'react-native-reanimated';

import { tokens, type SpringConfig } from '../theme/tokens';
import { useReduceMotion } from './useReduceMotion';

/** A strong ease-out for things arriving or spreading out: quick to start, so the eye sees it move at once. */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
/** A strong ease-in-out for something moving across the screen, or a line drawing itself. */
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

/**
 * Reanimated would check the setting itself, but only as it was when the app started. These helpers
 * ask `useReduceMotion` before they move anything, so Reanimated is told not to decide again. Give
 * this to every `withTiming` or `withSpring` that is only reached when motion is allowed.
 */
export const DECIDED = { reduceMotion: ReduceMotion.Never } as const;

/** Where something let go at `velocity` (dp a second) would come to rest, from where it is now. For worklets. */
export function project(velocity: number): number {
  'worklet';
  const SLOWING = 0.998;
  return ((velocity / 1000) * SLOWING) / (1 - SLOWING);
}

/** How far something follows a finger that has pulled it `over` dp past its edge: less and less. For worklets. */
export function rubberBand(over: number, size: number): number {
  'worklet';
  const GIVE = 0.55;
  return (over * size * GIVE) / (size + GIVE * Math.abs(over));
}

/**
 * Returns a function that gives a shared value its next target: a spring, or the end state at
 * once. An optional `delayMs` holds the spring back; it is skipped along with the spring.
 */
export function useSpringTo() {
  const reduced = useReduceMotion();
  return useCallback(
    (to: number, config: SpringConfig = tokens.motion.arrive, delayMs = 0) => {
      if (reduced) return to;
      const spring = withSpring(to, { ...config, ...DECIDED });
      return delayMs > 0 ? withDelay(delayMs, spring) : spring;
    },
    [reduced],
  );
}

/** Like `useSpringTo`, for short fades: a timed move of `duration` ms, or the end state at once. */
export function useTimingTo() {
  const reduced = useReduceMotion();
  return useCallback(
    (to: number, duration: number = tokens.motion.base) =>
      reduced ? to : withTiming(to, { duration, easing: EASE_OUT, ...DECIDED }),
    [reduced],
  );
}

/**
 * Returns a function that gives a dial needle its next angle: a sweep of `motion.meter` that eases
 * in and out, so the needle picks up gently and settles without a jolt, or the end angle at once.
 * An optional `delayMs` holds the sweep back; it is skipped along with the sweep.
 */
export function useSweepTo() {
  const reduced = useReduceMotion();
  return useCallback(
    (to: number, delayMs = 0) => {
      if (reduced) return to;
      const sweep = withTiming(to, { duration: tokens.motion.meter, easing: Easing.inOut(Easing.cubic), ...DECIDED });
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
  const reduced = useReduceMotion();
  return useCallback(
    (times: number, peak: number) => {
      if (reduced) return 1;
      const swell = withSequence(
        withTiming(peak, { duration: tokens.motion.base, easing: EASE_OUT, ...DECIDED }),
        withTiming(1, { duration: tokens.motion.base, easing: EASE_OUT, ...DECIDED }),
      );
      return withRepeat(swell, times, false, undefined, ReduceMotion.Never);
    },
    [reduced],
  );
}

/**
 * Press feedback: down to `to` in `motion.press` ms while a finger is on, and back. Small round
 * buttons pass `motion.pressScaleSmall`, which has to be more to be seen.
 */
export function usePressScale(disabled: boolean, to: number = tokens.motion.pressScale) {
  const scale: SharedValue<number> = useSharedValue(1);
  const timingTo = useTimingTo();
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const onPressIn = useCallback(() => {
    if (!disabled) scale.value = timingTo(to, tokens.motion.press);
  }, [disabled, scale, timingTo, to]);
  const onPressOut = useCallback(() => {
    scale.value = timingTo(1, tokens.motion.press);
  }, [scale, timingTo]);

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
  const reduced = useReduceMotion();
  // With reduce motion it is in place from the first frame, never blank for one.
  const progress: SharedValue<number> = useSharedValue(reduced ? 1 : 0);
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

// How far a shaken field swings each way, and how long each swing takes: five swings, quickly
// smaller, add up to well under a third of a second.
const SHAKE = tokens.space[1];
const SWING_MS = tokens.motion.fast / 3;

/**
 * A short side-to-side shake, for a field whose answer was not accepted. Spread `style` onto an
 * `Animated.View` and call `shake()` when it should happen. With reduce motion it stays still; the
 * words that say what went wrong are the real message either way.
 */
export function useShake() {
  const reduced = useReduceMotion();
  const offset: SharedValue<number> = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  const shake = useCallback(() => {
    if (reduced) return;
    const swing = (to: number) => withTiming(to, { duration: SWING_MS, ...DECIDED });
    offset.value = withSequence(swing(-SHAKE), swing(SHAKE), swing(-SHAKE / 2), swing(SHAKE / 2), swing(0));
  }, [reduced, offset]);

  return { style, shake };
}

/**
 * A value that runs from 0 to 1 over `motion.loop` and starts again, for as long as `on` holds,
 * beginning `offsetMs` late so several of them can take turns. It rests at 0 when `on` is false
 * and, with reduce motion, never moves.
 */
export function useLoop(
  on: boolean,
  offsetMs = 0,
  easing: EasingFunction | EasingFunctionFactory = Easing.linear,
): SharedValue<number> {
  const reduced = useReduceMotion();
  const beat: SharedValue<number> = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(beat);
    beat.value = 0;
    if (!on || reduced) return undefined;
    beat.value = withDelay(
      offsetMs,
      withRepeat(
        withTiming(1, { duration: tokens.motion.loop, easing, ...DECIDED }),
        -1,
        false,
        undefined,
        ReduceMotion.Never,
      ),
    );
    return () => cancelAnimation(beat);
  }, [on, reduced, offsetMs, easing, beat]);

  return beat;
}

/**
 * A value that runs once from 0 to 1, for a line drawing itself: it waits `delayMs`, then takes
 * `duration` ms, easing in and out. With reduce motion it is 1 from the start, so the line is
 * simply there.
 */
export function useDrawIn(duration: number, delayMs = 0): SharedValue<number> {
  const reduced = useReduceMotion();
  const drawn: SharedValue<number> = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      drawn.value = 1;
      return;
    }
    drawn.value = withDelay(delayMs, withTiming(1, { duration, easing: EASE_IN_OUT, ...DECIDED }));
  }, [reduced, duration, delayMs, drawn]);

  return drawn;
}
