import { useEffect } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import type { MessageRole } from '../db/checkins';
import { say, useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { bubbleCorner, tokens } from '../theme/tokens';
import { useRiseIn, useTimingTo } from './motion';
import { Text } from './Text';
import { useReduceMotion } from './useReduceMotion';

type BubbleProps = {
  /** `assistant` is Sukoon, on the left; `user` is the person, on the right. */
  role: MessageRole;
  text: string;
  /** Skip the entrance, for messages that were already in the chat when it opened. */
  instant?: boolean;
  /**
   * Grow out of the typing dots instead of rising from below: for a reply that takes the dots'
   * place, so the dots seem to turn into it.
   */
  unfold?: boolean;
  /** Extra layout, such as a narrower bubble with a button beside it. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** How small an unfolding bubble starts: about the dots' own height, never from nothing. */
const FOLDED = 0.94;

/** The dots are already there, so the bubble is too: only its size and its words arrive. */
function useUnfold() {
  const reduced = useReduceMotion();
  const timingTo = useTimingTo();
  const open = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    open.value = timingTo(1, tokens.motion.base);
  }, [open, timingTo]);

  const bubble = useAnimatedStyle(() => ({ transform: [{ scale: FOLDED + (1 - FOLDED) * open.value }] }));
  const words = useAnimatedStyle(() => ({ opacity: open.value }));
  return { bubble, words };
}

/** One message in the chat. A new one eases up into place, or just appears with reduce motion. */
export function Bubble({ role, text, instant = false, unfold = false, style, testID }: BubbleProps) {
  const { c } = useTheme();
  const lang = useLang();
  const rise = useRiseIn(0);
  const opening = useUnfold();
  const mine = role === 'user';
  const speaker = mine ? say(lang, 'You', 'आप', 'Aap') : 'Sukoon';
  const unfolding = unfold && !instant;

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${speaker}: ${text}`}
      testID={testID}
      style={[
        styles.bubble,
        mine
          ? [styles.mine, { backgroundColor: c.raised }]
          : [styles.theirs, { backgroundColor: c.surface }],
        instant ? null : unfolding ? opening.bubble : rise,
        style,
      ]}
    >
      <Animated.View style={unfolding ? opening.words : undefined}>
        <Text>{text}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    maxWidth: '85%',
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[3],
  },
  theirs: { alignSelf: 'flex-start', transformOrigin: 'top left', ...bubbleCorner(false) },
  mine: { alignSelf: 'flex-end', ...bubbleCorner(true) },
});
