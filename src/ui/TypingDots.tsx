import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeProvider';
import { bubbleCorner, tokens } from '../theme/tokens';
import { DECIDED, EASE_OUT, useLoop } from './motion';
import { useReduceMotion } from './useReduceMotion';

type TypingDotsProps = {
  /** Read out instead of the dots: "Sukoon is writing", in the chat's language. */
  label: string;
  testID?: string;
};

const DOT = tokens.space[1];
/** How high a dot lifts at the top of its hop. */
const LIFT = tokens.space[0];
/** A resting dot is faded; at the top of its hop it is fully there. */
const REST = tokens.opacity.disabled;
/** Each dot hops in the first part of the beat, then rests while the others take their turn. */
const HOP_SHARE = 0.4;
/** The dots take turns, left to right, this far apart. */
const TURN_MS = tokens.motion.loop / 6;

function Dot({ beat, testID }: { beat: SharedValue<number>; testID: string }) {
  const { c } = useTheme();
  const style = useAnimatedStyle(() => {
    // A smooth hop: up and back down within the first part of the beat, still for the rest.
    const hop = beat.value < HOP_SHARE ? Math.sin((beat.value / HOP_SHARE) * Math.PI) : 0;
    return {
      opacity: REST + (1 - REST) * hop,
      transform: [{ translateY: -LIFT * hop }],
    };
  });
  return <Animated.View testID={testID} style={[styles.dot, { backgroundColor: c.textMuted }, style]} />;
}

/**
 * Sukoon's side of the chat while a reply is on its way: a bubble with three dots that hop in turn.
 * It fades in only after `motion.base`, so a reply that comes at once never flashes it. With reduce
 * motion the dots stay still and the bubble simply appears.
 */
export function TypingDots({ label, testID = 'typing-dots' }: TypingDotsProps) {
  const { c } = useTheme();
  const reduced = useReduceMotion();
  const first = useLoop(true, 0);
  const second = useLoop(true, TURN_MS);
  const third = useLoop(true, 2 * TURN_MS);

  const shown = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) {
      shown.value = 1;
    } else {
      shown.value = withDelay(tokens.motion.base, withTiming(1, { duration: tokens.motion.fast, easing: EASE_OUT, ...DECIDED }));
    }
  }, [reduced, shown]);
  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: interpolate(shown.value, [0, 1], [LIFT, 0]) }],
  }));

  return (
    <Animated.View
      accessible
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      testID={testID}
      style={[styles.bubble, { backgroundColor: c.surface }, bubbleStyle]}
    >
      <View style={styles.row}>
        <Dot beat={first} testID={`${testID}-1`} />
        <Dot beat={second} testID={`${testID}-2`} />
        <Dot beat={third} testID={`${testID}-3`} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Shaped like Sukoon's own bubbles, so it reads as the next thing Sukoon will say, and a reply
  // drawn with `unfold` seems to grow out of it.
  bubble: {
    alignSelf: 'flex-start',
    paddingVertical: tokens.space[3],
    paddingHorizontal: tokens.space[3],
    ...bubbleCorner(false),
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
});
