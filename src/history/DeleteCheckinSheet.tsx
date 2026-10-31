import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TextField } from '../member/Field';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import {
  DELETE_EXPLAIN,
  DELETE_FIELD,
  DELETE_NO,
  DELETE_TITLE,
  DELETE_YES,
} from './historyCopy';

/** True when the person has typed the word DELETE, in any case, with or without spaces round it. */
export function isDeleteWord(typed: string): boolean {
  return typed.trim().toUpperCase() === 'DELETE';
}

type DeleteCheckinSheetProps = {
  visible: boolean;
  /** Working on it: the delete button waits. */
  busy: boolean;
  /** Why it did not work. Shown here, because a toast would sit behind the sheet. */
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Asks the person to type DELETE before a check-in and its conversation are removed for good. */
export function DeleteCheckinSheet({ visible, busy, error, onConfirm, onCancel }: DeleteCheckinSheetProps) {
  const [typed, setTyped] = useState('');

  // A fresh, empty box each time the sheet opens.
  useEffect(() => {
    if (visible) setTyped('');
  }, [visible]);

  return (
    <Sheet visible={visible} onClose={onCancel}>
      <View style={styles.sheet}>
        <Text variant="label">{DELETE_TITLE}</Text>
        <Text>{DELETE_EXPLAIN}</Text>
        <TextField
          accessibilityLabel={DELETE_FIELD}
          placeholder={DELETE_FIELD}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
          invalid={error !== null}
        />
        {error ? <Text accessibilityLiveRegion="polite">{error}</Text> : null}
        <Button
          label={DELETE_YES}
          variant="danger"
          loading={busy}
          disabled={!isDeleteWord(typed)}
          onPress={onConfirm}
        />
        <Button label={DELETE_NO} variant="secondary" onPress={onCancel} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
});
