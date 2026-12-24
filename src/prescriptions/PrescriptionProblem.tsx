import { StyleSheet, View } from 'react-native';

import { useLang } from '../i18n';
import { tokens } from '../theme/tokens';
import { Button, type ButtonIcon } from '../ui/Button';
import { BackIcon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { prescriptionCopy } from './prescriptionCopy';

type PrescriptionProblemProps = {
  onBack: () => void;
  /** Nothing yet while it is still being read: only the way back is there. */
  message?: string;
  action?: { label: string; icon: ButtonIcon; press: () => void };
};

/** What the prescription screens show instead of a prescription: a way back, what is wrong, and what can be done. */
export function PrescriptionProblem({ onBack, message, action }: PrescriptionProblemProps) {
  const words = prescriptionCopy(useLang());
  return (
    <Screen scroll>
      <View style={styles.bar}>
        <Button label={words.back} icon={BackIcon} variant="ghost" onPress={onBack} style={styles.back} />
      </View>
      {message === undefined ? null : (
        <View style={styles.problem}>
          <Text variant="title" accessibilityRole="header">
            {message}
          </Text>
          {action === undefined ? null : <Button label={action.label} icon={action.icon} onPress={action.press} />}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row' },
  back: { paddingHorizontal: tokens.space[1], marginLeft: -tokens.space[1] },
  problem: { gap: tokens.space[3], paddingTop: tokens.space[4] },
});
