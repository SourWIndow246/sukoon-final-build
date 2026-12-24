import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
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

export const TWIG_HEIGHT = 40;
const MIDDLE = TWIG_HEIGHT / 2;
/** The wood, from end to end of the width it has. */
const wood = (width: number) =>
  `M4 ${MIDDLE}C${width * 0.15} 14 ${width * 0.27} 26 ${width / 2} ${MIDDLE}S${width * 0.86} 14 ${width - 4} ${MIDDLE}`;
const OPEN = 17;
const NEXT = 13;
const BUD = 9;
/** A leaf that is opening starts this small, already visible: nothing grows out of nowhere. */
const FROM = 0.4;

/** How many leaves share how much twig, in dp. */
type Room = { total: number; width: number };

/** Where a leaf's stem is. Leaves take turns above and below the twig. */
const stemOf = (index: number, { total, width }: Room) => {
  const up = index % 2 === 0;
  return { x: ((index + 0.5) * width) / total, y: up ? MIDDLE - 1 : MIDDLE + 1, up };
};
/** One leaf, leaning the way the twig grows. */
function leafAt(index: number, room: Room, length: number): string {
  const { x, y, up } = stemOf(index, room);
  return leaf(x, y, length, up ? 24 : 156, 0.42);
}
const leaves = (from: number, to: number, room: Room, length: number) =>
  Array.from({ length: Math.max(0, to - from) }, (_, i) => leafAt(from + i, room, length)).join('');

/** The leaf that has just opened, laid over the twig so it can grow from its own stem. */
function NewLeaf({ index, room, colour, opens }: { index: number; room: Room; colour: string; opens: boolean }) {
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

  const { x, y } = stemOf(index, room);
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { transformOrigin: [x, y, 0] }, style]}
      testID="twig-new-leaf"
    >
      <Svg width={room.width} height={TWIG_HEIGHT}>
        <Path d={leafAt(index, room, OPEN)} fill={colour} />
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
  // Drawn in real dp, so a leaf keeps its shape and its stem on any phone. Until the first layout
  // says how much room there is, take the screen less a page's margins.
  const { width: windowWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  const room: Room = { total: count, width: measured ?? windowWidth - tokens.space[3] * 2 };

  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      onLayout={(event) => {
        const { width } = event.nativeEvent.layout;
        if (width > 0) setMeasured(width);
      }}
      style={styles.twig}
      testID="twig"
    >
      <Svg width={room.width} height={TWIG_HEIGHT}>
        <Path d={wood(room.width)} fill="none" stroke={c.bark} strokeWidth={3.5} strokeLinecap="round" />
        {open < count ? (
          <Path
            d={leafAt(open, room, NEXT) + leaves(open + 1, count, room, BUD)}
            fill={c.bg}
            stroke={c.outline}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        ) : null}
        {open > 1 ? <Path d={leaves(0, open - 1, room, OPEN)} fill={c.primary} /> : null}
      </Svg>
      {open > 0 ? (
        <NewLeaf key={open} index={open - 1} room={room} colour={c.primary} opens={open !== already.current} />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({ twig: { alignSelf: 'stretch', height: TWIG_HEIGHT } });
