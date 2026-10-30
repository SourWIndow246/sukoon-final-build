import { StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';

import { PRACTICE_RESULT } from '../chat/chatCopy';
import type { Member } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { FaceAvatar } from '../ui/FaceAvatar';
import { Text } from '../ui/Text';
import { resultFor } from './resultCopy';

const FACE_SIZE = tokens.touch;

type ResultHeaderProps = {
  member: Member;
  /** The result came from the practice conversation, so it says so. */
  practice: boolean;
  onBack: () => void;
};

/** Back, then whose result this is, with their face, and the practice tag when it is only practice. */
export function ResultHeader({ member, practice, onBack }: ResultHeaderProps) {
  const { c } = useTheme();

  return (
    <View style={styles.header} testID="result-header">
      <Button label="Back" variant="ghost" icon={ChevronLeft} onPress={onBack} style={styles.back} />
      <View style={styles.who}>
        <FaceAvatar face={member.face} size={FACE_SIZE} />
        <View style={styles.words}>
          <Text variant="label" numberOfLines={2} accessibilityRole="header">
            {resultFor(member.name)}
          </Text>
          {practice ? (
            <View style={[styles.tag, { backgroundColor: c.raised, borderColor: c.line }]} testID="result-practice-tag">
              <Text variant="caption">{PRACTICE_RESULT}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: tokens.space[1] },
  back: { alignSelf: 'flex-start' },
  who: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  words: { flex: 1, gap: tokens.space[0], alignItems: 'flex-start' },
  tag: {
    paddingVertical: tokens.space[0],
    paddingHorizontal: tokens.space[2],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.sm,
  },
});
