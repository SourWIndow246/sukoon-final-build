import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { blendHex } from '../domain/contrast';
import type { Light } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { usePulse, useTimingTo } from './motion';
import { Text } from './Text';

type TrafficLightProps = {
  /** The chosen light. Leave it out while the chat is still going: every lamp stays dim. */
  light?: Light;
  /** The big line beside the lamps: "Still listening…" before a result, what to do after. */
  label: string;
  /** The quieter line under it. */
  sub: string;
};

/** Left to right, the way the result meter reads: green, yellow, red. */
const LAMPS: readonly Light[] = ['green', 'yellow', 'red'];

/** Red and yellow pulse twice, so they are hard to miss; green once, so it stays calm. */
const PULSES: Record<Light, number> = { green: 1, yellow: 2, red: 2 };

const LAMP_SIZE = tokens.space[5];
/** An unlit lamp is its own colour, faded. */
const DIM = tokens.opacity.tint;
/** How big a lit lamp swells while it pulses, and how far out its glow reaches. */
const PULSE_PEAK = 1.25;
const GLOW_SCALE = 1.6;
const GLOW_OPACITY = tokens.opacity.tint;

type LampProps = { name: Light; lit: boolean };

/** One lamp. When it is chosen it glows in, and pulses; when it is not it fades to dim. */
function Lamp({ name, lit }: LampProps) {
  const { c } = useTheme();
  const timingTo = useTimingTo();
  const pulse = usePulse();

  // `level` runs 0 (dim) to 1 (lit); `swell` is the size the pulse is at.
  const level = useSharedValue(0);
  const swell = useSharedValue(1);

  useEffect(() => {
    level.value = timingTo(lit ? 1 : 0, lit ? tokens.motion.slow : tokens.motion.fast);
    swell.value = lit ? pulse(PULSES[name], PULSE_PEAK) : 1;
  }, [lit, name, level, swell, timingTo, pulse]);

  const lampStyle = useAnimatedStyle(() => ({
    opacity: DIM + (1 - DIM) * level.value,
    transform: [{ scale: swell.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: level.value * GLOW_OPACITY,
    transform: [{ scale: GLOW_SCALE * swell.value }],
  }));

  return (
    <View style={styles.slot}>
      <Animated.View pointerEvents="none" style={[styles.round, { backgroundColor: c[name] }, glowStyle]} />
      <Animated.View
        testID={`lamp-${name}`}
        style={[styles.round, { backgroundColor: c[name], borderColor: c.line }, lampStyle]}
      />
    </View>
  );
}

/**
 * The traffic-light box pinned at the top of the care chat: three lamps in a housing, and a line
 * of words. Every lamp stays dim until the chat ends; then the chosen one glows and the box takes
 * a soft wash of its colour. The words always say what the lamp says, so colour is never the only cue.
 */
export function TrafficLight({ light, label, sub }: TrafficLightProps) {
  const { c } = useTheme();
  const timingTo = useTimingTo();

  // The wash is the lamp colour mixed into the surface, so the words on it can be checked for contrast.
  const wash = useMemo(
    () => (light === undefined ? c.surface : blendHex(c[light], c.surface, tokens.opacity.tint)),
    [light, c],
  );
  const washLevel = useSharedValue(0);
  useEffect(() => {
    washLevel.value = timingTo(light === undefined ? 0 : 1, tokens.motion.slow);
  }, [light, washLevel, timingTo]);
  const washStyle = useAnimatedStyle(() => ({ opacity: washLevel.value }));

  const spoken =
    light === undefined ? 'Traffic light: still listening' : `Traffic light: ${light}, ${label.toLowerCase()}`;

  return (
    <View
      accessible
      accessibilityLabel={spoken}
      accessibilityHint={sub}
      accessibilityLiveRegion="polite"
      style={[styles.box, { backgroundColor: c.surface, borderColor: c.line }]}
      testID="traffic-light"
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: wash }, washStyle]} />
      <View style={[styles.housing, { backgroundColor: c.bg, borderColor: c.line }]}>
        {LAMPS.map((name) => (
          <Lamp key={name} name={name} lit={light === name} />
        ))}
      </View>
      <View style={styles.words}>
        <Text variant="label">{label}</Text>
        {sub === '' ? null : <Text variant="caption">{sub}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    padding: tokens.space[2],
    overflow: 'hidden',
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.lg,
  },
  housing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    borderWidth: tokens.border.strong,
    borderRadius: tokens.radius.lg,
  },
  slot: { width: LAMP_SIZE, height: LAMP_SIZE, alignItems: 'center', justifyContent: 'center' },
  // The glow sits behind its lamp, the same size, and is scaled up from there.
  round: {
    position: 'absolute',
    width: LAMP_SIZE,
    height: LAMP_SIZE,
    borderWidth: tokens.border.hair,
    borderRadius: LAMP_SIZE / 2,
  },
  words: { flex: 1, gap: tokens.space[0] },
});
