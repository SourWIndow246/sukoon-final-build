import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { Check, Users } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { FaceAvatar } from '../ui/FaceAvatar';
import { usePressScale } from '../ui/motion';
import { Text } from '../ui/Text';

type FaceChipProps = {
  label: string;
  /** The person's face. Leave it out for the chip that means everyone. */
  face?: number;
  selected: boolean;
  onPress: () => void;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const ICON_SIZE = tokens.space[3];
// FaceAvatar draws cleanly from 40 dp; with a little padding above and below, the chip stays 48 dp.
const FACE_SIZE = tokens.touch - tokens.space[1];
const LONGEST_NAME = tokens.touch * 3;

/**
 * A pill with a small face and a name, for choosing whose check-ins to see. The chosen one fills
 * and gains a tick, so colour is not the only cue (the same as the kit's Chip).
 */
export function FaceChip({ label, face, selected, onPress }: FaceChipProps) {
  const { c } = useTheme();
  const press = usePressScale(false);
  const labelColor = selected ? c.onPrimary : c.text;
  const look = selected
    ? { backgroundColor: c.primary, borderColor: c.primary }
    : { backgroundColor: c.surface, borderColor: c.textMuted };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.chip, look, press.style]}
    >
      {selected ? <Check color={labelColor} size={ICON_SIZE} /> : null}
      {face === undefined ? (
        <Users color={labelColor} size={ICON_SIZE} />
      ) : (
        <FaceAvatar face={face} size={FACE_SIZE} />
      )}
      <Text variant="label" numberOfLines={1} style={[styles.label, { color: labelColor }]}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[0],
    paddingVertical: tokens.space[0],
    paddingHorizontal: tokens.space[2],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.lg,
  },
  label: { maxWidth: LONGEST_NAME },
});
