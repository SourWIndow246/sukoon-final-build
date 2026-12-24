import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { MARK, markHeight } from './art/mark';
import { useDrawIn } from './motion';
import { Text } from './Text';

const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);

const WIDTH = tokens.touch;
const HEIGHT = markHeight(WIDTH);

type WordmarkProps = {
  /** The text style for "sukoon", such as the theme's h1. */
  style?: StyleProp<TextStyle>;
  /** Centre the mark and the word, for a screen that centres its heading. */
  centered?: boolean;
  /** Layout for the whole mark, such as where it sits on the screen. */
  markStyle?: StyleProp<ViewStyle>;
  /** Already drawn, with no motion, for a screen that opens many times a day. */
  still?: boolean;
  /** The colour of the roof and the word, where the theme's own would not read. The light keeps its own. */
  color?: string;
};

type RoofProps = { color: string };

/** The roof draws itself once, left to right, and then the light comes on under it. */
function DrawnRoof({ color }: RoofProps) {
  const { c } = useTheme();
  const drawn = useDrawIn(tokens.motion.slow * 2, tokens.motion.base);
  const lit = useDrawIn(tokens.motion.slow, tokens.motion.base + tokens.motion.slow * 2);
  const roofProps = useAnimatedProps(() => ({ strokeDashoffset: MARK.length * (1 - drawn.value) }));
  const lightStyle = useAnimatedStyle(() => ({ opacity: lit.value }));

  return (
    <>
      <Svg width={WIDTH} height={HEIGHT} viewBox={MARK.viewBox}>
        <AnimatedPolyline
          points={MARK.roof}
          fill="none"
          stroke={color}
          strokeWidth={MARK.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[MARK.length, MARK.length]}
          animatedProps={roofProps}
        />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, lightStyle]} testID="wordmark-light">
        <Svg width={WIDTH} height={HEIGHT} viewBox={MARK.viewBox}>
          <Circle cx={MARK.light.cx} cy={MARK.light.cy} r={MARK.light.r} fill={c.glow} />
        </Svg>
      </Animated.View>
    </>
  );
}

function StillRoof({ color }: RoofProps) {
  const { c } = useTheme();
  return (
    <Svg width={WIDTH} height={HEIGHT} viewBox={MARK.viewBox}>
      <Polyline
        points={MARK.roof}
        fill="none"
        stroke={color}
        strokeWidth={MARK.stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={MARK.light.cx} cy={MARK.light.cy} r={MARK.light.r} fill={c.glow} />
    </Svg>
  );
}

/**
 * The Sukoon mark beside "sukoon". The mark is decoration, hidden from screen readers; the word is
 * read. It draws itself on the screens a person sees once or rarely (the first disclaimer, signing
 * in); anywhere else pass `still`. With reduce motion it is simply there.
 */
export function Wordmark({ style, centered = false, markStyle, still = false, color }: WordmarkProps) {
  const { c, mode } = useTheme();
  const own = color ?? (mode === 'dark' ? c.text : c.accent);

  return (
    <View style={[styles.mark, centered ? styles.centered : null, markStyle]}>
      <View
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="wordmark-roof"
      >
        {still ? <StillRoof color={own} /> : <DrawnRoof color={own} />}
      </View>
      <Text variant="display" style={[style, { color: own }]}>
        sukoon
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  centered: { alignSelf: 'center', justifyContent: 'center' },
});
