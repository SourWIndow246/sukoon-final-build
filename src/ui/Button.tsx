import type { ComponentType } from 'react';
import { ActivityIndicator, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens, type Palette } from '../theme/tokens';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

/** `hero` is for buttons on a hero card, where `primary` would nearly vanish into the panel. */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'hero';

/** Any drawing that takes a size and a colour: every icon in src/ui/icons does. */
export type ButtonIcon = ComponentType<{ size?: number; color?: string }>;

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** `large` is for the one thing a screen is there for: taller, with a bigger icon. */
  size?: 'normal' | 'large';
  /** Drawn beside the label, never instead of it. */
  icon?: ButtonIcon;
  /** Shows a spinner and ignores presses until the work is done. */
  loading?: boolean;
  disabled?: boolean;
  /** What a screen reader adds after the label, when the label alone does not say what happens. */
  hint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

type Look = { background: string; border: string; label: string };

function look(variant: ButtonVariant, c: Palette): Look {
  switch (variant) {
    case 'primary':
      return { background: c.primary, border: c.primary, label: c.onPrimary };
    case 'secondary':
      return { background: 'transparent', border: c.accent, label: c.accent };
    case 'danger':
      return { background: c.danger, border: c.danger, label: c.onDanger };
    case 'ghost':
      return { background: 'transparent', border: 'transparent', label: c.accent };
    case 'hero':
      return { background: c.onHero, border: c.onHero, label: c.hero };
  }
}

/**
 * A button that cannot be pressed yet keeps words a person can read, but loses its fill and gets a
 * faint edge, so it does not look like one that can.
 */
function disabledLook(variant: ButtonVariant, c: Palette): Look {
  return variant === 'hero'
    ? { background: 'transparent', border: c.line, label: c.onHero }
    : { background: 'transparent', border: variant === 'ghost' ? 'transparent' : c.line, label: c.textMuted };
}

/** The one button every screen uses: 48 dp tall at least (56 with Easy reading), and it goes down when pressed. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'normal',
  icon: Icon,
  loading = false,
  disabled = false,
  hint,
  style,
  testID,
}: ButtonProps) {
  const { c, icon, easyReading } = useTheme();
  const blocked = disabled || loading;
  const { background, border, label: labelColor } = disabled ? disabledLook(variant, c) : look(variant, c);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: blocked, busy: loading }}
      disabled={blocked}
      onPress={onPress}
      testID={testID}
      style={[
        styles.button,
        easyReading && styles.tall,
        size === 'large' && styles.large,
        { backgroundColor: background, borderColor: border },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={labelColor} size="small" testID="button-spinner" />
      ) : Icon ? (
        <Icon color={labelColor} size={size === 'large' ? icon.tab : icon.medium} />
      ) : null}
      <Text variant="label" style={[styles.label, { color: labelColor }]}>
        {label}
      </Text>
    </PressableScale>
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
    ...leafCorner('button'),
  },
  tall: { minHeight: tokens.touch + tokens.space[1] },
  large: { minHeight: tokens.touch + tokens.space[2], gap: tokens.space[2] },
  label: { flexShrink: 1, textAlign: 'center' },
});
