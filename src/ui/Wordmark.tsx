import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedProps } from 'react-native-reanimated';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { useDrawIn } from './motion';
import { Text } from './Text';

const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// The Sukoon mark, the same geometry as the app icon (a 256 grid): a roof, and one warm light under
// it, one stroke-width below the roof's inner peak. The view box crops to the mark and its stroke.
const ROOF: readonly (readonly [number, number])[] = [
  [48, 152],
  [128, 82],
  [208, 152],
];
const STROKE = 32;
const LIGHT = { cx: 128, cy: 163, r: 28 };
const VIEW_BOX = '32 61 192 130';
const WIDTH = 48;
const HEIGHT = (WIDTH * 130) / 192;
const POINTS = ROOF.map(([x, y]) => `${x},${y}`).join(' ');
/** The whole length of the roof line, so it can be drawn from nothing to all of it. */
const LENGTH = ROOF.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - ROOF[i][0], y - ROOF[i][1]), 0);

type WordmarkProps = {
  /** The text style for "sukoon", such as the theme's h1. */
  style?: StyleProp<TextStyle>;
  /** Centre the mark and the word, for a screen that centres its heading. */
  centered?: boolean;
  /** Layout for the whole mark, such as where it sits on the screen. */
  markStyle?: StyleProp<ViewStyle>;
};

/**
 * The Sukoon mark beside "sukoon". As the screen opens, the roof draws itself once, left to right,
 * and then the light comes on under it. Only for the screens a person sees once or rarely (the
 * first disclaimer, signing in); the mark is decoration, hidden from screen readers. With reduce
 * motion it is simply there.
 */
export function Wordmark({ style, centered = false, markStyle }: WordmarkProps) {
  const { c } = useTheme();
  const drawn = useDrawIn(tokens.motion.meter, tokens.motion.base);
  const lit = useDrawIn(tokens.motion.slow, tokens.motion.base + tokens.motion.meter);
  const roofProps = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - drawn.value) }));
  const lightProps = useAnimatedProps(() => ({ opacity: lit.value }));

  return (
    <View style={[styles.mark, centered ? styles.centered : null, markStyle]}>
      <Svg
        width={WIDTH}
        height={HEIGHT}
        viewBox={VIEW_BOX}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="wordmark-roof"
      >
        <AnimatedPolyline
          points={POINTS}
          fill="none"
          stroke={c.accent}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[LENGTH, LENGTH]}
          animatedProps={roofProps}
        />
        <AnimatedCircle cx={LIGHT.cx} cy={LIGHT.cy} r={LIGHT.r} fill={c.glow} animatedProps={lightProps} />
      </Svg>
      <Text style={[style, { color: c.accent }]}>sukoon</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  centered: { alignSelf: 'center', justifyContent: 'center' },
});
