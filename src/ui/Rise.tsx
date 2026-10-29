import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { useRiseIn } from './motion';

type RiseProps = {
  /** Position in the screen; later blocks start rising a little after earlier ones. */
  index: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: ReactNode;
};

/** A block of a screen that rises and fades in after the one before it, or just appears with reduce motion. */
export function Rise({ index, style, testID, children }: RiseProps) {
  const rise = useRiseIn(index);

  return (
    <Animated.View style={[style, rise]} testID={testID}>
      {children}
    </Animated.View>
  );
}
