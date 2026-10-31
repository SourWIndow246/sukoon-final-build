import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import type { LucideIcon } from 'lucide-react-native';

import { contrastRatio } from '../domain/contrast';
import { useTheme } from '../theme/ThemeProvider';
import { tokens, type Palette } from '../theme/tokens';
import { usePressScale } from './motion';
import { Text } from './Text';

/** `hero` is for buttons on a hero card, where `primary` would nearly vanish into the panel. */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'hero';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** Drawn beside the label, never instead of it. */
  icon?: LucideIcon;
  /** Shows a spinner and ignores presses until the work is done. */
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const ICON_SIZE = tokens.space[4];

/** Whichever of the two text colours reads better on a red button in this theme. */
function labelOnRed(c: Palette): string {
  return contrastRatio(c.onPrimary, c.red) >= contrastRatio(c.bg, c.red) ? c.onPrimary : c.bg;
}

function look(variant: ButtonVariant, c: Palette) {
  switch (variant) {
    case 'primary':
      return { background: c.primary, border: c.primary, label: c.onPrimary };
    case 'secondary':
      return { background: 'transparent', border: c.accent, label: c.accent };
    case 'danger':
      return { background: c.red, border: c.red, label: labelOnRed(c) };
    case 'ghost':
      return { background: 'transparent', border: 'transparent', label: c.accent };
    case 'hero':
      return { background: c.onHero, border: c.onHero, label: c.hero };
  }
}

/** The one button every screen uses: 48 dp tall at least (56 with Easy reading), springs down when pressed. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon: Icon,
  loading = false,
  disabled = false,
  style,
  testID,
}: ButtonProps) {
  const { c, easyReading } = useTheme();
  const blocked = disabled || loading;
  const press = usePressScale(blocked);
  const { background, border, label: labelColor } = look(variant, c);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: blocked, busy: loading }}
      disabled={blocked}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      testID={testID}
      style={[
        styles.button,
        easyReading && styles.tall,
        { backgroundColor: background, borderColor: border },
        disabled && styles.disabled,
        style,
        press.style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={labelColor} size="small" testID="button-spinner" />
      ) : Icon ? (
        <Icon color={labelColor} size={ICON_SIZE} />
      ) : null}
      <Text variant="label" style={[styles.label, { color: labelColor }]}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[1],
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[4],
    borderWidth: tokens.border.strong,
    borderRadius: tokens.radius.md,
  },
  tall: { minHeight: tokens.touch + tokens.space[1] },
  disabled: { opacity: tokens.opacity.disabled },
  label: { flexShrink: 1, textAlign: 'center' },
});
