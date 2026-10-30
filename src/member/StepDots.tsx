import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { useTimingTo } from '../ui/motion';

const DOT = tokens.space[3];

function Dot({ index, filled }: { index: number; filled: boolean }) {
  const { c } = useTheme();
  const timingTo = useTimingTo();

  // 0 is an empty ring, 1 a filled dot. The fill grows from the middle while it fades in.
  const fill = useSharedValue(filled ? 1 : 0);

  useEffect(() => {
    fill.value = timingTo(filled ? 1 : 0, tokens.motion.base);
  }, [filled, fill, timingTo]);

  const fillStyle = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scale: fill.value }],
  }));

  return (
    <View style={[styles.dot, { borderColor: c.accent }]} testID={`step-dot-${index}`}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: c.accent }, fillStyle]}
        testID={`step-dot-fill-${index}`}
      />
    </View>
  );
}

/**
 * One dot per step. The dot of the step you are on, and of those before it, fills in. They are
 * left out of what a screen reader reads: the "Step 1 of 2" line beside them says the same.
 */
export function StepDots({ step, count }: { step: number; count: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.row}>
      {Array.from({ length: count }, (_, index) => (
        <Dot key={index} index={index} filled={index <= step} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  dot: {
    width: DOT,
    height: DOT,
    borderWidth: tokens.border.strong,
    borderRadius: DOT / 2,
    overflow: 'hidden',
  },
});
