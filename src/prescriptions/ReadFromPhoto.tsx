import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { PrescriptionReadIcon } from '../ui/icons';
import { DECIDED, EASE_OUT } from '../ui/motion';
import { Text } from '../ui/Text';
import { useReduceMotion } from '../ui/useReduceMotion';
import { rxCopy } from './rxCopy';

const TINT = tokens.opacity.tint;
const FADE = { duration: tokens.motion.meter, easing: EASE_OUT, ...DECIDED };
const PASS = { duration: tokens.motion.meter, easing: Easing.linear, ...DECIDED };

/**
 * Around a field the reading filled in: a green wash that fades away shows where to look, and words that
 * stay until the person changes the field say what to do.
 */
export function ReadFromPhoto({ filled, children }: { filled: boolean; children: ReactNode }) {
  const { c, icon } = useTheme();
  const reduced = useReduceMotion();
  const { fromPhoto } = rxCopy(useLang());
  const wash = useSharedValue(0);
  useEffect(() => {
    if (!filled || reduced) return;
    wash.set(TINT);
    wash.set(withTiming(0, FADE));
  }, [filled, reduced, wash]);
  const style = useAnimatedStyle(() => ({ opacity: wash.get() }));

  return (
    <View style={styles.field}>
      {children}
      {filled ? (
        <View style={styles.note}>
          <PrescriptionReadIcon color={c.accent} size={icon.small} />
          <Text variant="caption" style={styles.words}>
            {fromPhoto}
          </Text>
        </View>
      ) : null}
      <Animated.View pointerEvents="none" style={[styles.wash, { backgroundColor: c.accent }, style]} />
    </View>
  );
}

/** One line going down and up over the photo while it is being read. Nothing with reduce motion: the button says it. */
export function ScanLine({ height }: { height: number }) {
  const { c } = useTheme();
  const reduced = useReduceMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    y.set(withRepeat(withTiming(height - tokens.border.strong, PASS), -1, true, undefined, DECIDED.reduceMotion));
    return () => cancelAnimation(y);
  }, [height, reduced, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  if (reduced) return null;
  return <Animated.View pointerEvents="none" style={[styles.line, { backgroundColor: c.accent }, style]} testID="scan-line" />;
}

const styles = StyleSheet.create({
  field: { gap: tokens.space[1] },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[0] },
  words: { flex: 1 },
  wash: { position: 'absolute', top: -tokens.space[1], bottom: -tokens.space[1], left: -tokens.space[3], right: -tokens.space[3] },
  line: { position: 'absolute', top: 0, left: 0, right: 0, height: tokens.border.strong },
});
