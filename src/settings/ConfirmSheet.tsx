import { StyleSheet, View } from 'react-native';

import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';

type ConfirmSheetProps = {
  visible: boolean;
  /** The question, in plain words. */
  question: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Working on it: the confirm button waits. */
  busy?: boolean;
  /** Why it did not work. Shown here, because a toast would sit behind the sheet. */
  error?: string | null;
};

/** Ask before doing something that is hard to notice has happened: a question and a yes and a no. */
export function ConfirmSheet({
  visible,
  question,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  busy = false,
  error = null,
}: ConfirmSheetProps) {
  return (
    <Sheet visible={visible} onClose={onCancel}>
      <View style={styles.sheet}>
        <Text variant="label">{question}</Text>
        {error ? <Text accessibilityLiveRegion="polite">{error}</Text> : null}
        <Button label={confirmLabel} loading={busy} onPress={onConfirm} />
        <Button label={cancelLabel} variant="secondary" onPress={onCancel} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
});
