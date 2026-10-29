import { StyleSheet, View } from 'react-native';

import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Rise } from '../ui/Rise';

type AnswerButtonsProps = {
  options: string[];
  /** Stops taps while an answer is being sent. */
  disabled: boolean;
  /** A tap sends the option's own words, as if the person had typed them. */
  onPick: (option: string) => void;
};

/** The choices for a question: big full-width buttons that stagger in one after another. */
export function AnswerButtons({ options, disabled, onPick }: AnswerButtonsProps) {
  return (
    <View style={styles.list} testID="answer-buttons">
      {options.map((option, index) => (
        <Rise key={option} index={index}>
          <Button
            label={option}
            variant="secondary"
            disabled={disabled}
            onPress={() => onPick(option)}
            style={styles.answer}
          />
        </Rise>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: tokens.space[2] },
  // Taller than the 48 dp minimum: these are the buttons a worried person presses most.
  answer: { minHeight: tokens.touch + tokens.space[2] },
});
