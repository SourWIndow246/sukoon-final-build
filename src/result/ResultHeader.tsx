import { StyleSheet, View } from 'react-native';

import { AI_RESULT_TAG, aiNote } from '../ai/aiCopy';
import { PRACTICE_RESULT, practiceNote } from '../chat/chatCopy';
import type { Lang, Member } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LeafAvatar } from '../ui/art';
import { Button } from '../ui/Button';
import { AiIcon, BackIcon, PracticeIcon } from '../ui/icons';
import { Text } from '../ui/Text';
import { backLabel, resultFor } from './resultCopy';

type WhoProps = { member: Member; lang: Lang };

/** Whose result this is: their face, and the page's name in full however long theirs is. */
export function ResultWho({ member, lang }: WhoProps) {
  return (
    <View style={styles.who}>
      <LeafAvatar face={member.face} age={member.age} size={tokens.touch} />
      <Text variant="label" accessibilityRole="header" style={styles.name}>
        {resultFor(member.name, lang)}
      </Text>
    </View>
  );
}

type ResultHeaderProps = WhoProps & {
  onBack: () => void;
  /** Only Back: on red with large text, where Call 112 needs the room and the name follows further down. */
  backOnly?: boolean;
};

/** Back, then whose result this is. With large text the name goes under Back, so neither is squeezed. */
export function ResultHeader({ member, lang, onBack, backOnly = false }: ResultHeaderProps) {
  const { largeText } = useTheme();

  return (
    <View style={largeText ? styles.stacked : styles.header} testID="result-header">
      <Button label={backLabel(lang)} variant="ghost" icon={BackIcon} onPress={onBack} style={styles.back} />
      {backOnly ? null : <ResultWho member={member} lang={lang} />}
    </View>
  );
}

/**
 * Where the result came from: practice, or an AI's suggestion. The English line is required word for
 * word; in Hindi or Hinglish the same note the chat showed follows it.
 */
export function ResultSource({ practice, lang }: { practice: boolean; lang: Lang }) {
  const { c, icon, largeText } = useTheme();
  const note = practice ? practiceNote(lang) : aiNote(lang);
  const Icon = practice ? PracticeIcon : AiIcon;

  return (
    <View
      style={[largeText ? styles.sourceStacked : styles.source, { borderColor: c.line }]}
      testID={practice ? 'result-practice-tag' : 'result-ai-tag'}
    >
      <Icon color={c.accent} size={icon.medium} />
      <View style={largeText ? null : styles.words}>
        <Text variant="caption">{practice ? PRACTICE_RESULT : AI_RESULT_TAG}</Text>
        {note === null ? null : (
          <Text variant="caption" muted testID="result-tag-note">
            {note}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  stacked: { alignItems: 'flex-start', gap: tokens.space[1] },
  // Its words line up with the page's own margin.
  back: { paddingHorizontal: tokens.space[1], marginLeft: -tokens.space[1] },
  who: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  name: { flexShrink: 1 },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingVertical: tokens.space[2],
    borderTopWidth: tokens.border.hair,
    borderBottomWidth: tokens.border.hair,
  },
  sourceStacked: {
    gap: tokens.space[0],
    paddingVertical: tokens.space[2],
    borderTopWidth: tokens.border.hair,
    borderBottomWidth: tokens.border.hair,
  },
  words: { flex: 1 },
});
