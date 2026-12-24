import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { DECIDED, EASE_OUT } from '../motion';
import { useReduceMotion } from '../useReduceMotion';
import { Glow } from './Glow';
import { MARK, markHeight } from './mark';

type LogoLanternProps = {
  /** Width of the roof in dp. */
  size: number;
  /** Let the light come on once as the screen opens. Only where a person sees it rarely. */
  play?: boolean;
  /** Length in dp of the cord it hangs from. Leave it out for the mark alone. */
  cord?: number;
};

/** How wide the light is, beside the roof. */
const GLOW_SIZE = 1.8;
const PEAK_GAP = 0.1;

/** The Sukoon mark hung up as a lantern: a roof, and one warm light under it. Decoration only. */
export const LogoLantern = memo(function LogoLantern({ size, play = false, cord = 0 }: LogoLanternProps) {
  const { c, mode } = useTheme();
  const reduced = useReduceMotion();
  const still = reduced || !play;
  const height = markHeight(size);

  const lit = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    lit.value = still ? 1 : withTiming(1, { duration: tokens.motion.slow, easing: EASE_OUT, ...DECIDED });
  }, [still, lit]);
  const lightStyle = useAnimatedStyle(() => ({ opacity: lit.value }));

  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ width: size, height: height + cord }}
      testID="logo-lantern"
    >
      {cord === 0 ? null : (
        <View style={[styles.cord, { height: cord + height * PEAK_GAP, backgroundColor: c.bark }]} />
      )}
      <View style={{ width: size, height, marginTop: cord }}>
        <Glow colour={c.glow} size={size * GLOW_SIZE} x={size / 2} y={size * MARK.lightAt} level={lit} />
        <Svg width={size} height={height} viewBox={MARK.viewBox}>
          <Polyline
            points={MARK.roof}
            fill="none"
            stroke={mode === 'dark' ? c.text : c.accent}
            strokeWidth={MARK.stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, lightStyle]}>
          <Svg width={size} height={height} viewBox={MARK.viewBox}>
            <Circle cx={MARK.light.cx} cy={MARK.light.cy} r={MARK.light.r} fill={c.glow} />
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  cord: {
    position: 'absolute',
    top: 0,
    left: '50%',
    width: tokens.border.strong,
    marginLeft: -tokens.border.strong / 2,
  },
});
