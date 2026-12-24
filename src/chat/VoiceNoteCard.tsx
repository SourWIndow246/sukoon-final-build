import { Linking, StyleSheet, View } from 'react-native';

import type { Lang } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { InfoIcon, SettingsIcon } from '../ui/icons';
import { Text } from '../ui/Text';
import { micDenied, openPhoneSettings, voiceFailed, voiceTypingNote } from '../voice/voiceCopy';
import type { VoiceProblem } from './Composer';

/** `first`: voice typing is being used for the first time, so the person is told where their voice goes. */
export type VoiceNote = 'first' | VoiceProblem;

const WORDS: Record<VoiceNote, (lang: Lang) => string> = {
  first: voiceTypingNote,
  denied: micDenied,
  failed: voiceFailed,
};

/** A note about voice typing, in the thread: it stays to be read and covers nothing. */
export function VoiceNoteCard({ note, lang }: { note: VoiceNote; lang: Lang }) {
  const { c, icon } = useTheme();
  return (
    <View testID={`voice-note-${note}`}>
      <View style={styles.row}>
        <InfoIcon color={c.accent} size={icon.medium} />
        <Text variant="caption" accessibilityLiveRegion="polite" style={styles.words}>
          {WORDS[note](lang)}
        </Text>
      </View>
      {note === 'denied' ? (
        <Button
          label={openPhoneSettings(lang)}
          icon={SettingsIcon}
          variant="ghost"
          onPress={() => void Linking.openSettings().catch(() => undefined)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[1] },
  words: { flex: 1 },
});
