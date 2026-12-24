import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { tick } from '../ui/haptics';
import { PressableScale } from '../ui/PressableScale';

type ChoiceProps = {
  selected: boolean;
  onPress: () => void;
  /** What a screen reader calls it. */
  label: string;
  /** "button" for picking one of several, "checkbox" for picking any number. */
  role?: 'button' | 'checkbox';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Something with a picture to pick, such as a face or a person. The one picked is ringed in the accent
 * colour and tinted. The ring is the same width either way, so nothing shifts when it is picked.
 */
export function Choice({ selected, onPress, label, role = 'button', disabled = false, style, children }: ChoiceProps) {
  const { c } = useTheme();
  return (
    <PressableScale
      accessibilityLabel={label}
      accessibilityRole={role}
      accessibilityState={role === 'checkbox' ? { checked: selected, disabled } : { selected, disabled }}
      disabled={disabled}
      onPress={() => {
        tick();
        onPress();
      }}
      style={[
        styles.choice,
        selected ? { backgroundColor: c.raised, borderColor: c.accent } : { backgroundColor: 'transparent', borderColor: disabled ? 'transparent' : c.line },
        style,
      ]}
    >
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  choice: { borderWidth: tokens.border.strong, ...leafCorner('chip') },
});
