import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import type { MessageRole } from '../db/checkins';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { useRiseIn } from './motion';
import { Text } from './Text';

type BubbleProps = {
  /** `assistant` is Sukoon, on the left; `user` is the person, on the right. */
  role: MessageRole;
  text: string;
  /** Skip the entrance, for messages that were already in the chat when it opened. */
  instant?: boolean;
  /** Extra layout, such as a narrower bubble with a button beside it. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** One message in the chat. A new one eases up into place, or just appears with reduce motion. */
export function Bubble({ role, text, instant = false, style, testID }: BubbleProps) {
  const { c } = useTheme();
  const rise = useRiseIn(0);
  const mine = role === 'user';

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${mine ? 'You' : 'Sukoon'}: ${text}`}
      testID={testID}
      style={[
        styles.bubble,
        mine
          ? [styles.mine, { backgroundColor: c.primary, borderColor: c.primary }]
          : [styles.theirs, { backgroundColor: c.surface, borderColor: c.line }],
        instant ? null : rise,
        style,
      ]}
    >
      <Text style={mine ? { color: c.onPrimary } : undefined}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    maxWidth: '85%',
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.md,
  },
  // The corner nearest the speaker is squarer, so each bubble points back at who said it.
  theirs: { alignSelf: 'flex-start', borderBottomLeftRadius: tokens.radius.sm },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: tokens.radius.sm },
});
