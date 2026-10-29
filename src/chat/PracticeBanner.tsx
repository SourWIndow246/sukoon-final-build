import { StyleSheet, View } from 'react-native';
import { FlaskConical } from 'lucide-react-native';

import type { Lang } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Text } from '../ui/Text';
import { PRACTICE_BANNER, practiceNote } from './chatCopy';

const ICON_SIZE = tokens.space[3];

/** The permanent notice on a practice chat. The English wording is fixed; Hindi and Hinglish add a line beneath. */
export function PracticeBanner({ lang }: { lang: Lang }) {
  const { c } = useTheme();
  const note = practiceNote(lang);

  return (
    <View style={[styles.banner, { backgroundColor: c.raised, borderColor: c.line }]} testID="practice-banner">
      <FlaskConical color={c.accent} size={ICON_SIZE} />
      <View style={styles.words}>
        <Text variant="caption">{PRACTICE_BANNER}</Text>
        {note === null ? null : <Text variant="caption">{note}</Text>}
      </View>
    </View>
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
