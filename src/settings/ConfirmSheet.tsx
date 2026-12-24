import { StyleSheet, View } from 'react-native';

import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { Notice } from './Notice';

type ConfirmSheetProps = {
  visible: boolean;
  title: string;
  /** The question, in plain words. */
  question: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Working on it: the buttons wait and the sheet stays. */
  busy?: boolean;
  /** Why it did not work. Shown here, because a toast would sit behind the sheet. */
  error?: string | null;
};

/** Ask before doing something that is hard to notice has happened: a question and a yes and a no. */
export function ConfirmSheet({
  visible,
  title,
  question,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  busy = false,
  error = null,
}: ConfirmSheetProps) {
  return (
    <Sheet visible={visible} onClose={onCancel} title={title} dismissable={!busy}>
      <View style={styles.sheet}>
        <Text>{question}</Text>
        {error ? <Notice text={error} /> : null}
        <Button label={confirmLabel} loading={busy} onPress={onConfirm} />
        <Button label={cancelLabel} variant="secondary" disabled={busy} onPress={onCancel} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
});
