import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LEAF } from '../ui/art/shapes';
import { tick } from '../ui/haptics';
import type { SukoonIcon } from '../ui/icons';
import { useTimingTo } from '../ui/motion';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { onOff } from './settingsCopy';

const TRACK = { width: tokens.space[5] + tokens.space[4], height: tokens.space[5] };
const LEAF_SIZE = tokens.icon.small;
const EDGE = (TRACK.height - LEAF_SIZE) / 2 - tokens.border.strong;
const TRAVEL = TRACK.width - TRACK.height;

const Leaf = ({ color }: { color: string }) => (
  <Svg width={LEAF_SIZE} height={LEAF_SIZE} viewBox="0 0 100 100">
    <Path d={LEAF} fill={color} />
  </Svg>
);

/** The drawn switch: a leaf that slides across and lights its track. It takes no touches of its own. */
function LeafSwitch({ on }: { on: boolean }) {
  const { c } = useTheme();
  const timingTo = useTimingTo();
  const at = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    at.set(timingTo(on ? 1 : 0, tokens.motion.fast));
  }, [at, on, timingTo]);

  const lit = useAnimatedStyle(() => ({ opacity: at.get() }));
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() * TRAVEL }] }));

  return (
    <View style={[styles.track, { borderColor: c.outline }]}>
      <Animated.View style={[styles.lit, { backgroundColor: c.primary }, lit]} />
      <Animated.View style={[styles.leaf, slide]}>
        <Leaf color={c.outline} />
        <Animated.View style={[StyleSheet.absoluteFill, lit]}>
          <Leaf color={c.onPrimary} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

type SwitchRowProps = {
  label: string;
  /** Plain words under the row saying what the switch does. */
  hint: string;
  icon?: SukoonIcon;
  /** null until it has been read: the row keeps its place, shows neither side and cannot be pressed. */
  value: boolean | null;
  onToggle: () => void;
  testID: string;
};

/**
 * One on/off choice. The whole row is the switch, so it is easy to hit and a screen reader finds one
 * control, named by `label`. The hint is its own text, so it is read even with hints turned off: some of
 * them say what leaves the phone.
 */
export function SwitchRow({ label, hint, icon: Icon, value, onToggle, testID }: SwitchRowProps) {
  const { c, icon, easyReading, largeText } = useTheme();
  const lang = useLang();
  const withIcon = Icon !== undefined && !largeText;

  return (
    <View style={largeText ? styles.spaced : null}>
      <PressableScale
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityState={{ checked: value ?? undefined, disabled: value === null, busy: value === null }}
        disabled={value === null}
        onPress={() => {
          tick();
          onToggle();
        }}
        style={[styles.row, easyReading && styles.tall, largeText && styles.stacked]}
        testID={testID}
      >
        {withIcon ? <Icon color={c.accent} size={icon.medium} /> : null}
        <Text variant="label" style={largeText ? null : styles.label}>
          {label}
        </Text>
        <View style={styles.state}>
          {value === null ? null : (
            <>
              <Text variant="caption">{onOff(value, lang)}</Text>
              <LeafSwitch on={value} />
            </>
          )}
        </View>
      </PressableScale>
      <Text variant="caption" style={withIcon ? { paddingLeft: icon.medium + tokens.space[2] } : null}>
        {hint}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: tokens.touch, flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  tall: { minHeight: tokens.touch + tokens.space[1] },
  spaced: { gap: tokens.space[0] },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: tokens.space[0] },
  label: { flex: 1 },
  // Its height is kept while nothing is known, so nothing below moves when the answer comes.
  state: { minHeight: TRACK.height, flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  track: {
    width: TRACK.width,
    height: TRACK.height,
    borderWidth: tokens.border.strong,
    borderRadius: TRACK.height / 2,
    justifyContent: 'center',
  },
  lit: {
    position: 'absolute',
    top: -tokens.border.strong,
    bottom: -tokens.border.strong,
    left: -tokens.border.strong,
    right: -tokens.border.strong,
    borderRadius: TRACK.height / 2,
  },
  leaf: { position: 'absolute', left: EDGE },
});
