import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { DECIDED, EASE_OUT } from '../ui/motion';
import { useReduceMotion } from '../ui/useReduceMotion';
import { useTheme } from './ThemeProvider';
import { tokens } from './tokens';

function Fading({ ground }: { ground: string }) {
  // With reduce motion too: it is a fade, nothing moves, and the flash it covers is worse.
  const duration = useReduceMotion() ? tokens.motion.fast : tokens.motion.base;
  const left = useSharedValue(1);
  useEffect(() => {
    left.set(withTiming(0, { duration, easing: EASE_OUT, ...DECIDED }));
  }, [duration, left]);
  const style = useAnimatedStyle(() => ({ opacity: left.get() }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: ground }, style]}
      testID="theme-veil"
    />
  );
}

/**
 * Fades from the old look to the new when someone changes it, or the text size: a sheet of the old ground
 * colour, put up in the same drawing as the new palette and gone in a moment. A saved look being put back
 * (as the app opens, or after a backup) has none. Mount it once, last, over the whole app.
 */
export function ThemeVeil() {
  const { c, easyReading, chosen } = useTheme();
  const [seen, setSeen] = useState({ ground: c.bg, easyReading, chosen });
  const [veil, setVeil] = useState<{ key: number; ground: string } | null>(null);

  // Set while drawing, not in an effect: an effect would let one frame of the new look through first.
  if (seen.ground !== c.bg || seen.easyReading !== easyReading || seen.chosen !== chosen) {
    const changed = seen.ground !== c.bg || seen.easyReading !== easyReading;
    if (changed && seen.chosen !== chosen) setVeil({ key: chosen, ground: seen.ground });
    setSeen({ ground: c.bg, easyReading, chosen });
  }

  return veil === null ? null : <Fading key={veil.key} ground={veil.ground} />;
}
