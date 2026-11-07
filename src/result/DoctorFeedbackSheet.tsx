import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DOCTOR_NOTE_MAX, type DoctorFeedback, type DoctorVerdict } from '../db/checkins';
import { TextField } from '../member/Field';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import {
  DOCTOR_CANCEL,
  DOCTOR_NOTE,
  DOCTOR_SAVE,
  DOCTOR_SHEET_HINT,
  DOCTOR_SHEET_TITLE,
  VERDICTS,
  verdictLabel,
} from './doctorCopy';

type DoctorFeedbackSheetProps = {
  visible: boolean;
  /** The answer given before, to start from. */
  current: DoctorFeedback | null;
  busy?: boolean;
  error?: string | null;
  onSave: (feedback: { verdict: DoctorVerdict; note: string }) => void;
  onClose: () => void;
};

/** One of four answers and an optional note. Nothing is saved until Save. */
export function DoctorFeedbackSheet({ visible, current, busy = false, error = null, onSave, onClose }: DoctorFeedbackSheetProps) {
  const [verdict, setVerdict] = useState<DoctorVerdict | null>(current?.verdict ?? null);
  const [note, setNote] = useState(current?.note ?? '');

  // Each opening starts from what is saved, not from an answer left unsaved last time.
  useEffect(() => {
    if (!visible) return;
    setVerdict(current?.verdict ?? null);
    setNote(current?.note ?? '');
  }, [visible, current]);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={styles.sheet} testID="doctor-feedback-sheet">
        <Text variant="title" accessibilityRole="header">
          {DOCTOR_SHEET_TITLE}
        </Text>
        <Text muted>{DOCTOR_SHEET_HINT}</Text>
        <View style={styles.choices}>
          {VERDICTS.map((option) => (
            <Chip key={option} label={verdictLabel(option)} selected={verdict === option} onPress={() => setVerdict(option)} />
          ))}
        </View>
        <TextField
          accessibilityLabel={DOCTOR_NOTE}
          placeholder={DOCTOR_NOTE}
          multiline
          maxLength={DOCTOR_NOTE_MAX}
          onChangeText={setNote}
          value={note}
        />
        {error ? <Text accessibilityLiveRegion="polite">{error}</Text> : null}
        <Button
          label={DOCTOR_SAVE}
          loading={busy}
          disabled={verdict === null}
          onPress={() => verdict !== null && onSave({ verdict, note })}
        />
        <Button label={DOCTOR_CANCEL} variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
  choices: { gap: tokens.space[1] },
});
