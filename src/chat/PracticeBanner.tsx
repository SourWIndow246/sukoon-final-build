import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import { FlaskConical, Sparkles } from 'lucide-react-native';

import { AI_BANNER, AI_REPORT, aiNote } from '../ai/aiCopy';
import type { Lang } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { PRACTICE_BANNER, practiceNote } from './chatCopy';

const ICON_SIZE = tokens.space[3];

type NoticeProps = {
  icon: ComponentType<{ color: string; size: number }>;
  /** The fixed English words, then a line in the person's language if there is one. */
  lines: string[];
  testID: string;
  /** A small action at the end of the notice, when there is one. */
  action?: { label: string; onPress: () => void };
};

/** A permanent notice at the top of a chat. */
function Notice({ icon: Icon, lines, testID, action }: NoticeProps) {
  const { c } = useTheme();

  return (
    <View style={[styles.banner, { backgroundColor: c.raised, borderColor: c.line }]} testID={testID}>
      <Icon color={c.accent} size={ICON_SIZE} />
      <View style={styles.words}>
        {lines.map((line) => (
          <Text key={line} variant="caption">
            {line}
          </Text>
        ))}
      </View>
      {action ? <Button label={action.label} variant="ghost" onPress={action.onPress} /> : null}
    </View>
  );
}

/** The permanent notice on a practice chat. The English wording is fixed; Hindi and Hinglish add a line beneath. */
export function PracticeBanner({ lang }: { lang: Lang }) {
  const note = practiceNote(lang);
  return <Notice icon={FlaskConical} lines={note === null ? [PRACTICE_BANNER] : [PRACTICE_BANNER, note]} testID="practice-banner" />;
}

/**
 * The permanent notice on a smart (AI) chat. The English wording is fixed; Hindi and Hinglish add a
 * line beneath. `onReport` reports the latest reply.
 */
export function AiBanner({ lang, onReport }: { lang: Lang; onReport: () => void }) {
  const note = aiNote(lang);
  return (
    <Notice
      icon={Sparkles}
      lines={note === null ? [AI_BANNER] : [AI_BANNER, note]}
      testID="ai-banner"
      action={{ label: AI_REPORT, onPress: onReport }}
    />
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[1],
    paddingVertical: tokens.space[0],
    paddingHorizontal: tokens.space[2],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.sm,
  },
  words: { flex: 1 },
});
