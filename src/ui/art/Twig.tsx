import { memo, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { DECIDED } from '../motion';
import { useReduceMotion } from '../useReduceMotion';
import { leaf } from './shapes';

type TwigProps = {
  /** Questions answered so far. */
  done: number;
  /** How many there will be, one leaf each. */
  total: number;
};

const WIDTH = 332;
export const TWIG_HEIGHT = 40;
const VIEW_BOX = `0 0 ${WIDTH} ${TWIG_HEIGHT}`;
const MIDDLE = TWIG_HEIGHT / 2;
const TWIG = `M4 ${MIDDLE}C50 14 90 26 166 ${MIDDLE}S286 14 ${WIDTH - 4} ${MIDDLE}`;
const OPEN = 17;
const NEXT = 13;
const BUD = 9;
/** A leaf that is opening starts this small, already visible: nothing grows out of nowhere. */
const FROM = 0.4;

const place = (index: number, total: number) => ({
  x: ((index + 0.5) * WIDTH) / total,
  up: index % 2 === 0,
});
/** Leaves take turns above and below the twig, leaning the way it grows. */
function leafAt(index: number, total: number, length: number): string {
  const { x, up } = place(index, total);
  return leaf(x, up ? MIDDLE - 1 : MIDDLE + 1, length, up ? 24 : 156, 0.42);
}
const leaves = (from: number, to: number, total: number, length: number) =>
  Array.from({ length: Math.max(0, to - from) }, (_, i) => leafAt(from + i, total, length)).join('');

/** The leaf that has just opened, laid over the twig so it can grow from its own stem. */
function NewLeaf({ index, total, colour, opens }: { index: number; total: number; colour: string; opens: boolean }) {
  const reduced = useReduceMotion();
  const still = reduced || !opens;
  const open = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    open.value = still ? 1 : withSpring(1, { ...tokens.motion.arrive, ...DECIDED });
  }, [still, open]);
  const style = useAnimatedStyle(() => ({
    opacity: open.value,
    transform: [{ scale: FROM + (1 - FROM) * open.value }],
  }));

  const { x } = place(index, total);
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { transformOrigin: `${(x / WIDTH) * 100}% 50%` }, style]}
      testID="twig-new-leaf"
    >
      <Svg width="100%" height={TWIG_HEIGHT} viewBox={VIEW_BOX}>
        <Path d={leafAt(index, total, OPEN)} fill={colour} />
      </Svg>
    </Animated.View>
  );
}

/**
 * How far along the questions are: a leaf opens on the twig for each answer, the next one waits
 * half grown, the rest are buds. It fills the width it is given. Put the words beside it, "3 of 8
 * questions done"; the picture itself is hidden from screen readers.
 */
export const Twig = memo(function Twig({ done, total }: TwigProps) {
  const { c } = useTheme();
  const count = Math.max(1, Math.round(total));
  const open = Math.min(Math.max(0, Math.round(done)), count);
  // Leaves that were there when the twig first showed, as in a check-in picked up again, do not open again.
  const already = useRef(open);

  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.twig}
      testID="twig"
    >
      <Svg width="100%" height={TWIG_HEIGHT} viewBox={VIEW_BOX}>
        <Path d={TWIG} fill="none" stroke={c.bark} strokeWidth={3.5} strokeLinecap="round" />
        {open < count ? (
          <Path
            d={leafAt(open, count, NEXT) + leaves(open + 1, count, count, BUD)}
            fill={c.bg}
            stroke={c.outline}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        ) : null}
        {open > 1 ? <Path d={leaves(0, open - 1, count, OPEN)} fill={c.primary} /> : null}
      </Svg>
      {open > 0 ? (
        <NewLeaf key={open} index={open - 1} total={count} colour={c.primary} opens={open !== already.current} />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({ twig: { alignSelf: 'stretch', height: TWIG_HEIGHT } });
