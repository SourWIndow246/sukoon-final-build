import { StyleSheet, View } from 'react-native';

import { AI_BANNER, aiNote } from '../ai/aiCopy';
import type { Lang } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { AiIcon, PracticeIcon } from '../ui/icons';
import { Text } from '../ui/Text';
import { PRACTICE_BANNER, practiceNote } from './chatCopy';
import type { EngineKind } from './engineChoice';

/** The fixed notice again in the person's language; null in English, which needs no second line. */
export function kindNote(kind: EngineKind, lang: Lang): string | null {
  return kind === 'ai' ? aiNote(lang) : practiceNote(lang);
}

/**
 * What this chat is, and that it is not a doctor. It is on every chat, and its English words are fixed.
 * `note` is the same in the person's language, where there is room for it here.
 */
export function KindNotice({ kind, note }: { kind: EngineKind; note: string | null }) {
  const { c, icon } = useTheme();
  const Icon = kind === 'ai' ? AiIcon : PracticeIcon;

  return (
    <View style={styles.notice} testID={kind === 'ai' ? 'ai-banner' : 'practice-banner'}>
      <Icon color={c.accent} size={icon.medium} />
      <View style={styles.words}>
        <Text variant="caption">{kind === 'ai' ? AI_BANNER : PRACTICE_BANNER}</Text>
        {note === null ? null : (
          <Text variant="caption" muted>
            {note}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  words: { flex: 1 },
});
