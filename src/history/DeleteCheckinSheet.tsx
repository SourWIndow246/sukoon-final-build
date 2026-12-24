import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Lang } from '../domain/types';
import { say } from '../i18n/say';
import { TextField } from '../member/Field';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { TrashIcon } from '../ui/icons';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { deleteAction, deleteExplain, deleteField, deleteNo, deleteTitle } from './historyCopy';

// Any of the three is taken whatever the app speaks, and the ways phones spell the Hindi one.
const WORDS = ['DELETE', 'HATAO', 'हटाएँ', 'हटाएं', 'हटाये', 'हटाए'].map((word) => word.normalize('NFC'));

/** True when the person has typed the word, in any case, with or without spaces round it. */
export function isDeleteWord(typed: string): boolean {
  return WORDS.includes(typed.trim().normalize('NFC').toUpperCase());
}

type DeleteCheckinSheetProps = {
  visible: boolean;
  lang?: Lang;
  /** Working on it: the delete button waits, and the sheet stays. */
  busy: boolean;
  /** Why it did not work. Shown here, because a toast would sit behind the sheet. */
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Asks the person to type the word before a check-in and its conversation are removed for good. */
export function DeleteCheckinSheet({ visible, lang = 'English', busy, error, onConfirm, onCancel }: DeleteCheckinSheetProps) {
  const [typed, setTyped] = useState('');

  // A fresh, empty box each time the sheet opens.
  useEffect(() => {
    if (visible) setTyped('');
  }, [visible]);

  return (
    <Sheet
      visible={visible}
      onClose={onCancel}
      title={deleteTitle(lang)}
      closeLabel={say(lang, 'Close', 'बंद करें', 'Band karein')}
      dismissable={!busy}
      testID="delete-checkin"
    >
      <View style={styles.sheet}>
        <Text>{deleteExplain(lang)}</Text>
        <Text variant="label">{deleteField(lang)}</Text>
        <TextField
          accessibilityLabel={deleteField(lang)}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
          invalid={error !== null}
        />
        {error ? (
          <Text variant="label" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button
          label={deleteAction(lang)}
          variant="danger"
          icon={TrashIcon}
          loading={busy}
          disabled={!isDeleteWord(typed)}
          onPress={onConfirm}
        />
        <Button label={deleteNo(lang)} variant="secondary" disabled={busy} onPress={onCancel} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
});
