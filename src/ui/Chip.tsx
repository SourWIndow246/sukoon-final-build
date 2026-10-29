import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { Check } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { usePressScale } from './motion';
import { Text } from './Text';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const ICON_SIZE = tokens.space[3];

/** A pill for choosing one thing. Selected chips fill and gain a tick, so colour is not the only cue. */
export function Chip({ label, selected = false, onPress }: ChipProps) {
  const { c } = useTheme();
  const press = usePressScale(false);
  const labelColor = selected ? c.onPrimary : c.text;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.chip,
        selected
          ? { backgroundColor: c.primary, borderColor: c.primary }
          : { backgroundColor: c.surface, borderColor: c.textMuted },
        press.style,
      ]}
    >
      {selected ? <Check color={labelColor} size={ICON_SIZE} /> : null}
      <Text variant="label" style={{ color: labelColor }}>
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
    paddingHorizontal: tokens.space[3],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.lg,
  },
});
