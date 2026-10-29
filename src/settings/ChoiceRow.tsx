import { StyleSheet, View } from 'react-native';

import { tokens } from '../theme/tokens';
import { Chip } from '../ui/Chip';

export type Choice<T extends string> = { value: T; label: string };

type ChoiceRowProps<T extends string> = {
  choices: readonly Choice<T>[];
  value: T;
  onChoose: (value: T) => void;
};

/** Choose one of a few: the chosen one is filled and ticked, so it is not shown by colour alone. */
export function ChoiceRow<T extends string>({ choices, value, onChoose }: ChoiceRowProps<T>) {
  return (
    <View style={styles.row}>
      {choices.map((choice) => (
        <Chip
          key={choice.value}
          label={choice.label}
          selected={choice.value === value}
          onPress={() => onChoose(choice.value)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] },
});
