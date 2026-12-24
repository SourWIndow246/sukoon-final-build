import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import type { ButtonIcon } from './Button';
import { tick } from './haptics';
import { CheckIcon } from './icons';
import { useTimingTo } from './motion';
import { PressableScale } from './PressableScale';
import { Text } from './Text';
import { useReduceMotion } from './useReduceMotion';

type ChipProps = {
  label: string;
  selected?: boolean;
  /** Leave off for a chip that only shows something: it is then a label, not a button. */
  onPress?: () => void;
  /** Drawn before the label, never instead of it. */
  icon?: ButtonIcon;
  /** `kin` is for what runs in the family, and only that. */
  tone?: 'primary' | 'kin';
  disabled?: boolean;
  testID?: string;
};

// The tick sits in the padding a chip has anyway, so choosing one never changes its width and
// never shoves its neighbours.
const TICK_EDGE = tokens.space[0];

/** The tick of a chip that has just been chosen. One that was chosen all along simply has it. */
function Tick({ color, size }: { color: string; size: number }) {
  const reduced = useReduceMotion();
  const timingTo = useTimingTo();
  const drawn = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    drawn.value = timingTo(1, tokens.motion.fast);
  }, [drawn, timingTo]);
  const style = useAnimatedStyle(() => ({
    opacity: drawn.value,
    transform: [{ scale: 0.8 + 0.2 * drawn.value }],
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.tick, style]}>
      <CheckIcon color={color} size={size} />
    </Animated.View>
  );
}

/**
 * For choosing one thing, or, without `onPress`, for showing one. Selected chips fill and gain a
 * tick, so colour is not the only cue.
 */
export function Chip({
  label,
  selected = false,
  onPress,
  icon: Icon,
  tone = 'primary',
  disabled = false,
  testID,
}: ChipProps) {
  const { c, icon, easyReading } = useTheme();
  const [fill, onFill] = tone === 'kin' ? [c.kin, c.onKin] : [c.primary, c.onPrimary];
  const labelColor = selected ? onFill : disabled ? c.textMuted : c.text;
  // A label that cannot be pressed is filled, not outlined, so it does not look like a choice.
  const idle =
    onPress === undefined
      ? { backgroundColor: c.raised, borderColor: c.raised }
      : { backgroundColor: c.surface, borderColor: disabled ? c.line : c.outline };
  const look = [
    styles.chip,
    easyReading && styles.tall,
    // Room for the tick on one side, and the same on the other so the words stay in the middle.
    (onPress !== undefined || selected) && { paddingHorizontal: icon.small + TICK_EDGE + tokens.space[0] / 2 },
    selected ? { backgroundColor: fill, borderColor: fill } : idle,
  ];

  const content = (
    <>
      {selected ? <Tick color={labelColor} size={icon.small} /> : null}
      {Icon ? <Icon color={labelColor} size={icon.small} /> : null}
      <Text variant="label" style={[styles.label, { color: labelColor }]}>
        {label}
      </Text>
    </>
  );

  if (onPress === undefined) {
    return (
      <View style={look} testID={testID}>
        {content}
      </View>
    );
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => {
        tick();
        onPress();
      }}
      style={look}
      testID={testID}
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: tokens.touch,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[1],
    paddingVertical: tokens.space[1],
    paddingHorizontal: tokens.space[3],
    borderWidth: tokens.border.strong,
    ...leafCorner('chip'),
  },
  tall: { minHeight: tokens.touch + tokens.space[1] },
  tick: { position: 'absolute', left: TICK_EDGE, top: 0, bottom: 0, justifyContent: 'center' },
  label: { flexShrink: 1, textAlign: 'center' },
});
