import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { EASE_OUT, useLoop } from './motion';
import { useReduceMotion } from './useReduceMotion';

type ListeningRingProps = {
  /** The width and height of the round button it sits behind. */
  size: number;
};

/** How far out a ring spreads before it is gone, and how strong it starts. */
const SPREAD = 1.6;
const START = tokens.opacity.disabled;

/**
 * A ring that spreads out from a round button and fades, again and again, while the microphone is
 * listening. Mount it behind the button only while listening. With reduce motion it is not drawn:
 * the filled button and its label already say the microphone is on.
 */
export function ListeningRing({ size }: ListeningRingProps) {
  const { c } = useTheme();
  const reduced = useReduceMotion();
  const beat = useLoop(!reduced, 0, EASE_OUT);

  const style = useAnimatedStyle(() => ({
    opacity: START * (1 - beat.value),
    transform: [{ scale: 1 + (SPREAD - 1) * beat.value }],
  }));

  if (reduced) return null;
  return (
    <Animated.View
      pointerEvents="none"
      testID="listening-ring"
      style={[
        styles.ring,
        { width: size, height: size, borderRadius: size / 2, borderColor: c.accent },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', borderWidth: tokens.border.strong },
});
