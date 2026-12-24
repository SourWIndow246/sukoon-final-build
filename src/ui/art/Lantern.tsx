import { memo, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import type { Light } from '../../domain/types';
import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { DECIDED, EASE_OUT } from '../motion';
import { useReduceMotion } from '../useReduceMotion';
import { Glow } from './Glow';
import { disc } from './shapes';
import { SIGNS } from './signs';

type LanternProps = {
  light: Light;
  lit: boolean;
  /** Width and height of the housing in dp. The glow reaches past it and takes no room. */
  size: number;
  /**
   * Show it happening: a lantern that opens lit drops on its cord, catches and glows; one that is
   * already hanging just lights. Leave it out where the light was already known, as in History.
   */
  play?: boolean;
  /** Length in dp of the cord it hangs from, drawn above the housing. */
  cord?: number;
};

// The housing on its own grid: the logo's roof over a round lamp whose centre is (0, 6).
const VIEW_BOX = '-38 -42 76 76';
const GRID = 76;
const LAMP = { x: 0, y: 6, r: 20 };
/** Where the lamp's centre is, down from the top, as a part of the whole. */
const LAMP_AT = (LAMP.y + 42) / GRID;
const HOUSING = `M-28 -7L0 -30L28 -7${disc(0, 6, 19)}`;
const HOUSING_STROKE = 13;
/** A thin edge round the housing, so it stands out from the dark green behind it. */
const EDGE_STROKE = 16.5;
/** Unlit, a lamp is a ring in its own colour round its sign: 3:1 on the housing, and clearly off. */
const RING = { r: 18.2, width: 2.6, opacity: 0.8 };
const SIGN_OFF = 'translate(-10.4 -4.4) scale(0.65)';
const SIGN_ON = 'translate(-13 -7) scale(0.8125)';
const SIGN_OFF_OPACITY = 0.8;

// How far up its cord a lantern starts, as a part of the cord, and when the lamp catches: just
// before the lantern comes to rest.
const DROP = 0.55;
const CATCH_MS = tokens.motion.slow * 0.6;

/**
 * The lit lamp, laid over the unlit one. A piece of its own, so each time it appears it starts from
 * how lit it is right then: a lamp lit a second time must not flash on for a frame first.
 */
function LitLamp({ light, size, level }: { light: Light; size: number; level: SharedValue<number> }) {
  const { c } = useTheme();
  const style = useAnimatedStyle(() => ({ opacity: level.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} testID={`lamp-${light}-on`}>
      <Svg width={size} height={size} viewBox={VIEW_BOX}>
        <Circle cx={LAMP.x} cy={LAMP.y} r={LAMP.r} fill={c[light]} />
        <G transform={SIGN_ON}>
          <Path d={SIGNS[light].d} fill={c.lantern} fillRule="evenodd" />
        </G>
      </Svg>
    </Animated.View>
  );
}

/** One of the three lamps, in its dark housing with a sign in it. */
export const Lantern = memo(function Lantern({ light, lit, size, play = false, cord = 0 }: LanternProps) {
  const { c } = useTheme();
  const reduced = useReduceMotion();
  const still = reduced || !play;
  // Only a lantern that is new to the screen drops, and only if it is the lit one.
  const drops = useRef(lit && !still);

  // `hung` runs 0 (drawn up) to 1 (in place); `on` is the lamp, `glow` the light around it.
  const hung = useSharedValue(drops.current ? 0 : 1);
  const on = useSharedValue(lit && still ? 1 : 0);
  const glow = useSharedValue(lit && still ? 1 : 0);

  useEffect(() => {
    if (!lit) {
      on.value = 0;
      glow.value = 0;
      return;
    }
    if (still) {
      hung.value = 1;
      on.value = 1;
      glow.value = 1;
      return;
    }
    // Red waits for nothing: it is lit as it drops.
    const wait = drops.current && light !== 'red' ? CATCH_MS : 0;
    drops.current = false;
    hung.value = withTiming(1, { duration: tokens.motion.slow, easing: EASE_OUT, ...DECIDED });
    on.value = withDelay(wait, withTiming(1, { duration: tokens.motion.base, easing: EASE_OUT, ...DECIDED }));
    glow.value = withDelay(wait, withTiming(1, { duration: tokens.motion.slow, easing: EASE_OUT, ...DECIDED }));
  }, [lit, light, still, hung, on, glow]);

  const up = cord * DROP;
  const hangStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -up * (1 - hung.value) }] }));
  const cordStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 - DROP * (1 - hung.value) }] }));

  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size + cord }}
      testID={`lamp-${light}`}
    >
      {cord === 0 ? null : (
        <Animated.View
          style={[styles.cord, { height: cord + size * CORD_INTO, backgroundColor: c.bark }, cordStyle]}
        />
      )}
      <Animated.View style={[{ width: size, height: size, marginTop: cord }, hangStyle]} testID={`lamp-${light}-hang`}>
        {lit ? <Glow colour={c[light]} size={size * GLOW_SIZE} x={size / 2} y={size * LAMP_AT} level={glow} /> : null}
        <Svg width={size} height={size} viewBox={VIEW_BOX}>
          <Path d={HOUSING} fill={c.outline} stroke={c.outline} strokeWidth={EDGE_STROKE} strokeLinecap="round" strokeLinejoin="round" />
          <Path d={HOUSING} fill={c.lantern} stroke={c.lantern} strokeWidth={HOUSING_STROKE} strokeLinecap="round" strokeLinejoin="round" />
          <Circle
            cx={LAMP.x}
            cy={LAMP.y}
            r={RING.r}
            fill="none"
            stroke={c[light]}
            strokeWidth={RING.width}
            strokeOpacity={RING.opacity}
            testID={`lamp-${light}-ring`}
          />
          <G transform={SIGN_OFF}>
            <Path
              d={SIGNS[light].d}
              fill={c[light]}
              fillRule="evenodd"
              fillOpacity={SIGN_OFF_OPACITY}
              testID={`lamp-${light}-sign`}
            />
          </G>
        </Svg>
        {lit ? <LitLamp light={light} size={size} level={on} /> : null}
      </Animated.View>
    </View>
  );
});

/** The cord runs a little way behind the housing, so no gap shows at the roof's peak. */
const CORD_INTO = 0.15;
/** How wide the light around a lit lamp is, beside the lantern. */
const GLOW_SIZE = 1.9;

const styles = StyleSheet.create({
  cord: {
    position: 'absolute',
    top: 0,
    left: '50%',
    width: tokens.border.strong,
    marginLeft: -tokens.border.strong / 2,
    transformOrigin: 'top',
  },
});
