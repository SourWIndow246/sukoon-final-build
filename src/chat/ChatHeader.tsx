import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronLeft, Volume2, VolumeX } from 'lucide-react-native';

import type { Lang, Member } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { FaceAvatar } from '../ui/FaceAvatar';
import { Text } from '../ui/Text';
import { READ_MESSAGES } from '../voice/voiceCopy';
import { backLabel } from './chatCopy';

const FACE_SIZE = tokens.touch - tokens.space[1];
const SPEAKER_SIZE = tokens.space[4];

/** Reading Sukoon's messages aloud, on or off: a small speaker, crossed out while off. */
export type SpeakerSwitch = { on: boolean; onToggle: () => void };

function Speaker({ on, onToggle }: SpeakerSwitch) {
  const { c } = useTheme();
  const Icon = on ? Volume2 : VolumeX;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={READ_MESSAGES}
      accessibilityState={{ checked: on }}
      onPress={onToggle}
      style={styles.speaker}
    >
      <Icon color={on ? c.accent : c.textMuted} size={SPEAKER_SIZE} />
    </Pressable>
  );
}

/** Back, who the chat is about, and the speaker. The back button says "Back" in words (in the chat's language), not just an arrow. */
export function ChatHeader({
  member,
  onBack,
  speaker,
  lang = 'English',
}: {
  member: Member | null;
  onBack: () => void;
  speaker?: SpeakerSwitch;
  lang?: Lang;
}) {
  return (
    <View style={styles.header}>
      <Button label={backLabel(lang)} variant="ghost" icon={ChevronLeft} onPress={onBack} />
      {member === null ? (
        <View style={styles.who} />
      ) : (
        <View style={styles.who}>
          <FaceAvatar face={member.face} size={FACE_SIZE} />
          <Text variant="label" numberOfLines={2} accessibilityRole="header" style={styles.name}>
            {member.name}
          </Text>
        </View>
      )}
      {speaker === undefined ? null : <Speaker {...speaker} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  name: { flex: 1 },
  speaker: { width: tokens.touch, height: tokens.touch, alignItems: 'center', justifyContent: 'center' },
});
