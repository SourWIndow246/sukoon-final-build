import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { usePressScale } from '../ui/motion';

type ChoiceProps = {
  selected: boolean;
  onPress: () => void;
  /** What a screen reader calls it. */
  label: string;
  /** "button" for picking one of several, "checkbox" for picking any number. */
  role?: 'button' | 'checkbox';
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Something with a picture to pick, such as a face or a person. The one picked is ringed in the
 * accent colour and tinted. The ring is the same width either way, so nothing shifts when it is picked.
 */
export function Choice({ selected, onPress, label, role = 'button', style, children }: ChoiceProps) {
  const { c } = useTheme();
  const press = usePressScale(false);

  return (
    <AnimatedPressable
      accessibilityLabel={label}
      accessibilityRole={role}
      accessibilityState={role === 'checkbox' ? { checked: selected } : { selected }}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.choice,
        selected
          ? { backgroundColor: c.raised, borderColor: c.accent }
          : { backgroundColor: c.surface, borderColor: c.line },
        style,
        press.style,
      ]}
    >
      {children}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  choice: { borderWidth: tokens.border.strong },
});
