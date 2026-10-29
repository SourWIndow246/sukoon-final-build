import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { useTimingTo } from './motion';

type ProgressLineProps = {
  /** Questions answered so far. */
  answered: number;
  /** How many questions there will be; one segment each. */
  expected: number;
  /** What a screen reader says. Defaults to "3 of 8 questions answered". */
  label?: string;
};

/** One segment. It is full from the start if its question was answered before the line appeared. */
function Segment({ index, filled }: { index: number; filled: boolean }) {
  const { c } = useTheme();
  const timingTo = useTimingTo();
  const fill = useSharedValue(filled ? 1 : 0);

  useEffect(() => {
    fill.value = timingTo(filled ? 1 : 0, tokens.motion.base);
  }, [filled, fill, timingTo]);

  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));

  return (
    <View testID={`progress-segment-${index}`} style={[styles.segment, { backgroundColor: c.line }]}>
      <Animated.View
        testID={`progress-fill-${index}`}
        style={[StyleSheet.absoluteFill, styles.fill, { backgroundColor: c.accent }, style]}
      />
    </View>
  );
}

/** A quiet line of segments under the traffic light; one fills for each question answered. */
export function ProgressLine({ answered, expected, label }: ProgressLineProps) {
  const spoken = label ?? `${Math.min(answered, expected)} of ${expected} questions answered`;

  return (
    <View accessible accessibilityLabel={spoken} style={styles.line}>
      {Array.from({ length: Math.max(expected, 0) }, (_, index) => (
        <Segment key={index} index={index} filled={index < answered} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: tokens.space[0] },
  segment: { flex: 1, height: tokens.space[0], overflow: 'hidden', borderRadius: tokens.radius.sm },
  // Grows from the left edge, so a segment fills the way a bar does.
  fill: { transformOrigin: 'left' },
});
