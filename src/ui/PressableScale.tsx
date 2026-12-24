import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { tokens } from '../theme/tokens';
import { usePressScale } from './motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = Omit<PressableProps, 'style' | 'children' | 'ref'> & {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** For a small round icon button: it goes down further, or the press would not be seen. */
  small?: boolean;
};

/**
 * Anything that can be pressed and is not a Button or a Chip: it goes down under the finger the
 * same way they do. It is a plain Pressable otherwise, so give it its own role and label.
 */
export function PressableScale({
  small = false,
  disabled,
  onPressIn,
  onPressOut,
  style,
  children,
  ...rest
}: PressableScaleProps) {
  const press = usePressScale(disabled === true, small ? tokens.motion.pressScaleSmall : tokens.motion.pressScale);

  return (
    <AnimatedPressable
      // A finger that slips a little is still the same press.
      pressRetentionOffset={tokens.space[3]}
      {...rest}
      disabled={disabled}
      onPressIn={(event) => {
        press.onPressIn();
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        press.onPressOut();
        onPressOut?.(event);
      }}
      style={[StyleSheet.flatten(style), press.style]}
    >
      {children}
    </AnimatedPressable>
  );
}
