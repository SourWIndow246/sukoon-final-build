import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

type GlowProps = {
  colour: string;
  /** How wide the widest ring is, in dp. */
  size: number;
  /** Where its centre sits in the parent. It is laid over the parent and takes no room. */
  x: number;
  y: number;
  /** 0 (dark) to 1 (glowing). Leave it out for a light that is simply on. */
  level?: SharedValue<number>;
};

/** Flat rings, each a little stronger than the one outside it: a glow without any blur. */
const RINGS = [
  { r: 50, opacity: 0.07 },
  { r: 42, opacity: 0.08 },
  { r: 34, opacity: 0.09 },
  { r: 27, opacity: 0.1 },
];
/** How small the light is as it starts to spread. */
const FROM = 0.75;

/** The light around a lit lamp. */
export const Glow = memo(function Glow({ colour, size, x, y, level }: GlowProps) {
  const spread = useAnimatedStyle(() => {
    const at = level === undefined ? 1 : level.value;
    return { opacity: at, transform: [{ scale: FROM + (1 - FROM) * at }] };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.glow, { left: x - size / 2, top: y - size / 2, width: size, height: size }, spread]}
      testID="glow"
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {RINGS.map((ring) => (
          <Circle key={ring.r} cx={50} cy={50} r={ring.r} fill={colour} fillOpacity={ring.opacity} />
        ))}
      </Svg>
    </Animated.View>
  );
});

const styles = StyleSheet.create({ glow: { position: 'absolute' } });
