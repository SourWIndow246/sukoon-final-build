import { StyleSheet, View } from 'react-native';

import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';

type ResultProblemProps = {
  title: string;
  /** The main thing to do next, when there is one: try again, or go on with the chat. */
  action?: { label: string; onPress: () => void; busy?: boolean };
  onBack: () => void;
};

/** A plain message and the way out, for a result that cannot be shown. */
export function ResultProblem({ title, action, onBack }: ResultProblemProps) {
  return (
    <Screen>
      <View style={styles.problem}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {action === undefined ? null : (
          <Button label={action.label} loading={action.busy} onPress={action.onPress} />
        )}
        <Button label="Back" variant={action === undefined ? 'primary' : 'ghost'} onPress={onBack} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  problem: { gap: tokens.space[3] },
});
