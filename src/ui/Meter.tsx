import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Path, Polygon } from 'react-native-svg';

import { pick } from '../domain/language';
import { lightHeadline } from '../domain/lightWords';
import type { Lang, Light } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { useSweepTo } from './motion';
import { Text } from './Text';

/** The dial, left to right: the zones, and the plain words under them. */
const ZONES: readonly { light: Light }[] = [{ light: 'green' }, { light: 'yellow' }, { light: 'red' }];

/** The word under each zone of the dial. */
function zoneLabel(light: Light, lang: Lang): string {
  switch (light) {
    case 'green':
      return pick(lang, 'Home care', 'घर पर देखभाल', 'Ghar par dekhbhal');
    case 'yellow':
      return pick(lang, 'Observe', 'नज़र रखें', 'Nazar rakhein');
    case 'red':
      return pick(lang, 'Hospital', 'अस्पताल', 'Hospital');
  }
}

/** The dial is a half circle read from its left end (0 degrees) to its right end (180). */
const DIAL_DEGREES = 180;
const ZONE_DEGREES = DIAL_DEGREES / ZONES.length;

/**
 * Where the needle points for a light, in degrees from the left end of the dial: the middle of its
 * zone. Green 30, yellow 90 (straight up), red 150.
 */
export function needleAngle(light: Light): number {
  const index = ZONES.findIndex((zone) => zone.light === light);
  return (index + 0.5) * ZONE_DEGREES;
}

// Sizes, all from the spacing scale. The dial is as wide as the room allows, up to MAX_WIDTH.
const MAX_WIDTH = tokens.space[5] * 10;
const RING = tokens.space[4];
const EDGE = tokens.space[0];
const HUB = tokens.space[2];
const NEEDLE_BASE = tokens.space[1];
/** A hairline of background between one zone and the next, in degrees. */
const ZONE_GAP_DEGREES = 2;

type Point = { x: number; y: number };

/** The point `degrees` round the dial from its left end, `radius` out from the centre. */
function onDial(centre: Point, radius: number, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180;
  return { x: centre.x - radius * Math.cos(radians), y: centre.y - radius * Math.sin(radians) };
}

/** An arc along the dial from `from` to `to` degrees, drawn clockwise over the top. */
function arc(centre: Point, radius: number, from: number, to: number): string {
  const start = onDial(centre, radius, from);
  const end = onDial(centre, radius, to);
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 0 1 ${end.x} ${end.y}`;
}

type MeterProps = {
  light: Light;
  /** Hold the needle at the green edge this many ms before it sweeps, so something else can happen first. */
  delayMs?: number;
  /** The language its words are in: the chat's, on a result. */
  lang?: Lang;
};

/**
 * The result meter: a half-circle dial in three zones (home care, observe, hospital) with a needle
 * that sweeps from the green edge to the chosen zone. It carries no numbers, only words, and reads
 * to a screen reader as one thing. The needle turns by transform alone, or snaps with reduce motion.
 */
export function Meter({ light, delayMs = 0, lang = 'English' }: MeterProps) {
  const { c } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const sweepTo = useSweepTo();

  const width = Math.min(MAX_WIDTH, windowWidth - tokens.space[3] * 2);
  const outer = width / 2 - EDGE;
  const centre: Point = { x: width / 2, y: EDGE + outer };
  const height = centre.y + HUB;
  // The needle stops just inside the ring, so it points at a zone without lying across its colour.
  const needleLength = outer - RING - EDGE;

  // The needle's turn, from 0 (pointing at the green edge) to its zone.
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = sweepTo(needleAngle(light), delayMs);
  }, [light, delayMs, turn, sweepTo]);
  const needleStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));

  return (
    <View
      accessible
      accessibilityLabel={`Meter: ${lightHeadline(light, lang).toLowerCase()}`}
      style={{ width }}
      testID="meter"
    >
      <View style={{ width, height }}>
        <Svg width={width} height={height}>
          {ZONES.map((zone, index) => {
            const from = index * ZONE_DEGREES + (index > 0 ? ZONE_GAP_DEGREES / 2 : 0);
            const to = (index + 1) * ZONE_DEGREES - (index < ZONES.length - 1 ? ZONE_GAP_DEGREES / 2 : 0);
            return (
              <Path
                key={zone.light}
                d={arc(centre, outer - RING / 2, from, to)}
                fill="none"
                stroke={c[zone.light]}
                strokeWidth={RING}
                testID={`meter-zone-${zone.light}`}
              />
            );
          })}
        </Svg>
        {/* A square twice the needle's length, centred on the hub, so turning it turns the needle about the hub. */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.needleTurn,
            { left: centre.x - needleLength, top: centre.y - needleLength, width: needleLength * 2, height: needleLength * 2 },
            needleStyle,
          ]}
          testID="meter-needle"
        >
          <Svg width={needleLength * 2} height={needleLength * 2}>
            {/* Drawn pointing at the green edge, which is where a turn of 0 leaves it. */}
            <Polygon
              points={`${needleLength},${needleLength - NEEDLE_BASE / 2} ${needleLength},${needleLength + NEEDLE_BASE / 2} 0,${needleLength}`}
              fill={c.text}
            />
          </Svg>
        </Animated.View>
        <View
          pointerEvents="none"
          style={[
            styles.hub,
            { left: centre.x - HUB, top: centre.y - HUB, backgroundColor: c.text, borderColor: c.bg },
          ]}
        />
      </View>
      <View style={styles.words}>
        {ZONES.map((zone, index) => (
          <Text
            key={zone.light}
            variant={zone.light === light ? 'label' : 'caption'}
            style={[styles.word, index === 0 ? styles.first : index === ZONES.length - 1 ? styles.last : styles.middle]}
          >
            {zoneLabel(zone.light, lang)}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  needleTurn: { position: 'absolute' },
  hub: {
    position: 'absolute',
    width: HUB * 2,
    height: HUB * 2,
    borderWidth: tokens.border.strong,
    borderRadius: HUB,
  },
  words: { flexDirection: 'row', gap: tokens.space[1], paddingTop: tokens.space[1] },
  word: { flex: 1 },
  first: { textAlign: 'left' },
  middle: { textAlign: 'center' },
  last: { textAlign: 'right' },
});
