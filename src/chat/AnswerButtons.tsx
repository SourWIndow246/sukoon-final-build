import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { findOptionIndex } from '../domain/questions';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { SeverityLeaf } from '../ui/art';
import { CheckIcon } from '../ui/icons';
import { useTimingTo } from '../ui/motion';
import { PressableScale } from '../ui/PressableScale';
import { Rise } from '../ui/Rise';
import { Text } from '../ui/Text';

type AnswerButtonsProps = {
  options: string[];
  /** The one that was tapped, while it is being saved: it stays lit with a tick and the others fade. */
  picked?: string | null;
  /** A tap sends the option's own words, as if the person had typed them. */
  onPick: (option: string) => void;
};

/** "How bad is it?", counted from 0 as in the question bank. */
const SEVERITY_QUESTION = 3;
/** Between the answer itself and what it means: "Mild · usual activities okay". */
const DOT = ' · ';

/** How bad each option says it is, when these are the options of "How bad is it?" in any language. */
export function severityOf(options: string[]): (0 | 1 | 2)[] | null {
  const levels = options.map((option) => findOptionIndex(SEVERITY_QUESTION, option));
  return levels.length === 3 && levels.every((level, index) => level === index) ? [0, 1, 2] : null;
}

/** Faded back while another answer is the chosen one. */
function Fade({ away, children }: { away: boolean; children: ReactNode }) {
  const timingTo = useTimingTo();
  const shown = useSharedValue(1);
  useEffect(() => {
    shown.value = timingTo(away ? tokens.opacity.disabled : 1, tokens.motion.fast);
  }, [away, shown, timingTo]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** The choices for a question: big full-width leaves that come in one after another. */
export function AnswerButtons({ options, picked = null, onPick }: AnswerButtonsProps) {
  const { c, icon, largeText } = useTheme();
  const levels = severityOf(options);
  const leafSize = largeText ? tokens.space[5] : tokens.touch - tokens.space[0];

  return (
    <View style={styles.list} testID="answer-buttons">
      {options.map((option, index) => {
        const chosen = option === picked;
        const [answer, ...meaning] = option.split(DOT);
        const ink = { color: chosen ? c.onPrimary : c.text };
        return (
          <Fade key={option} away={picked !== null && !chosen}>
            <Rise index={index}>
              <PressableScale
                accessibilityRole="button"
                // A screen reader would read the dot aloud.
                accessibilityLabel={option.split(DOT).join(', ')}
                accessibilityState={{ disabled: picked !== null, selected: chosen }}
                disabled={picked !== null}
                onPress={() => onPick(option)}
                style={[
                  styles.answer,
                  { borderColor: c.accent, backgroundColor: chosen ? c.primary : 'transparent' },
                ]}
              >
                {levels === null ? null : (
                  <View style={{ width: leafSize, minHeight: leafSize }}>
                    {chosen ? null : <SeverityLeaf level={levels[index]} size={leafSize} />}
                  </View>
                )}
                <View style={styles.words}>
                  <Text variant="label" style={ink}>
                    {answer}
                  </Text>
                  {meaning.length === 0 ? null : <Text style={ink}>{meaning.join(DOT)}</Text>}
                </View>
                {/* The tick has its place from the start, so choosing never moves the words. */}
                <View style={{ width: icon.medium }}>
                  {chosen ? (
                    <View testID="answer-tick">
                      <CheckIcon color={c.onPrimary} size={icon.medium} />
                    </View>
                  ) : null}
                </View>
              </PressableScale>
            </Rise>
          </Fade>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: tokens.space[2] },
  // Taller than the 48 dp minimum: these are what a worried person presses most.
  answer: {
    minHeight: tokens.touch + tokens.space[2],
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingVertical: tokens.space[1],
    paddingLeft: tokens.space[4],
    paddingRight: tokens.space[2],
    borderWidth: tokens.border.strong,
    ...leafCorner('button'),
  },
  words: { flex: 1 },
});
