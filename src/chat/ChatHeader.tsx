import { StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';

import type { Member } from '../domain/types';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { FaceAvatar } from '../ui/FaceAvatar';
import { Text } from '../ui/Text';

const FACE_SIZE = tokens.touch - tokens.space[1];

/** Back, and who the chat is about. The back button says "Back" in words, not just an arrow. */
export function ChatHeader({ member, onBack }: { member: Member | null; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <Button label="Back" variant="ghost" icon={ChevronLeft} onPress={onBack} />
      {member === null ? null : (
        <View style={styles.who}>
          <FaceAvatar face={member.face} size={FACE_SIZE} />
          <Text variant="label" numberOfLines={1} accessibilityRole="header" style={styles.name}>
            {member.name}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  name: { flex: 1 },
});
