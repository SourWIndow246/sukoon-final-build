import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedProps } from 'react-native-reanimated';
import Svg, { Polyline } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { useDrawIn } from './motion';
import { Text } from './Text';

const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);

// A calm heartbeat, drawn in a 120 by 24 box: a flat run, a small rise, the beat, and flat again.
const BEAT: readonly (readonly [number, number])[] = [
  [0, 14],
  [34, 14],
  [40, 10],
  [46, 14],
  [52, 14],
  [56, 2],
  [61, 22],
  [65, 14],
  [74, 14],
  [80, 9],
  [87, 14],
  [120, 14],
];
const WIDTH = 120;
const HEIGHT = 24;
const POINTS = BEAT.map(([x, y]) => `${x},${y}`).join(' ');
/** The whole length of the line, so it can be drawn from nothing to all of it. */
const LENGTH = BEAT.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - BEAT[i][0], y - BEAT[i][1]), 0);

type WordmarkProps = {
  /** The text style for "sukoon.", such as the theme's h1. */
  style?: StyleProp<TextStyle>;
  /** Centre the word and its line, for a screen that centres its heading. */
  centered?: boolean;
  /** Layout for the whole mark, such as where it sits on the screen. */
  markStyle?: StyleProp<ViewStyle>;
};

/**
 * "sukoon." with a heartbeat line under it that draws itself once, left to right, as the screen
 * opens. Only for the screens a person sees once or rarely (the first disclaimer, signing in); the
 * line is decoration, hidden from screen readers. With reduce motion it is simply there.
 */
export function Wordmark({ style, centered = false, markStyle }: WordmarkProps) {
  const { c } = useTheme();
  const drawn = useDrawIn(tokens.motion.meter, tokens.motion.base);
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - drawn.value) }));

  return (
    <View style={[styles.mark, centered ? styles.centered : null, markStyle]}>
      <Text style={[style, { color: c.accent }]}>sukoon.</Text>
      <Svg
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="wordmark-beat"
      >
        <AnimatedPolyline
          points={POINTS}
          fill="none"
          stroke={c.accent}
          strokeWidth={tokens.border.strong}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[LENGTH, LENGTH]}
          animatedProps={lineProps}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: 'flex-start', gap: tokens.space[0] },
  centered: { alignItems: 'center' },
});
