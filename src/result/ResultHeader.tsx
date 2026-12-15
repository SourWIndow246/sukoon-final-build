import { StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';

import { AI_RESULT_TAG, aiNote } from '../ai/aiCopy';
import { PRACTICE_RESULT, backLabel, practiceNote } from '../chat/chatCopy';
import type { Lang, Member } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { FaceAvatar } from '../ui/FaceAvatar';
import { Text } from '../ui/Text';
import { resultFor } from './resultCopy';

const FACE_SIZE = tokens.touch;

type ResultHeaderProps = {
  member: Member;
  /** The result came from the practice conversation, so it says so. Otherwise it came from the AI, and says that. */
  practice: boolean;
  /** The language the chat was in. */
  lang?: Lang;
  onBack: () => void;
};

/**
 * Back, then whose result this is, with their face, and a tag saying whether it is practice or an AI
 * suggestion. The tag stays in English word for word, like the chat's banners; in Hindi or Hinglish the
 * same note the chat showed sits under it.
 */
export function ResultHeader({ member, practice, lang = 'English', onBack }: ResultHeaderProps) {
  const { c } = useTheme();
  const note = practice ? practiceNote(lang) : aiNote(lang);

  return (
    <View style={styles.header} testID="result-header">
      <Button label={backLabel(lang)} variant="ghost" icon={ChevronLeft} onPress={onBack} style={styles.back} />
      <View style={styles.who}>
        <FaceAvatar face={member.face} size={FACE_SIZE} />
        <View style={styles.words}>
          <Text variant="label" numberOfLines={2} accessibilityRole="header">
            {resultFor(member.name, lang)}
          </Text>
          <View
            style={[styles.tag, { backgroundColor: c.raised, borderColor: c.line }]}
            testID={practice ? 'result-practice-tag' : 'result-ai-tag'}
          >
            <Text variant="caption">{practice ? PRACTICE_RESULT : AI_RESULT_TAG}</Text>
          </View>
          {note === null ? null : (
            <Text variant="caption" muted testID="result-tag-note">
              {note}
            </Text>
          )}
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
