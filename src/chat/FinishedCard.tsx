import { StyleSheet, View } from 'react-native';

import { lightLabel } from '../domain/lightWords';
import type { Lang, TriageSuggestion } from '../domain/types';
import { RedActions } from '../result/RedActions';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Rise } from '../ui/Rise';
import { Text } from '../ui/Text';
import { seeFullResult, startNewCheckin } from './chatCopy';

const DOT = tokens.space[3];

type FinishedCardProps = {
  result: TriageSuggestion;
  lang: Lang;
  /** A new check-in is being started. */
  busy: boolean;
  onOpenResult: () => void;
  onStartNew: () => void;
};

/**
 * What the chat ends with: how it went in a word and a heading, the way to the full result, and a
 * fresh start. On red, Call 112 and the nearest emergency department come first, so nobody needs
 * another tap to reach the dialler.
 */
export function FinishedCard({ result, lang, busy, onOpenResult, onStartNew }: FinishedCardProps) {
  const { c } = useTheme();

  return (
    <Rise index={0} style={styles.finished} testID="finished-card">
      <Card tone="raised" style={styles.card}>
        <View style={styles.word}>
          {/* The word says how it went; the dot is only a second cue. */}
          <View style={[styles.dot, { backgroundColor: c[result.light] }]} />
          <Text variant="label">{lightLabel(result.light, lang)}</Text>
        </View>
        <Text variant="title" accessibilityRole="header">
          {result.heading}
        </Text>
        {result.light === 'red' ? <RedActions lang={lang} /> : null}
        <Button label={seeFullResult(lang)} onPress={onOpenResult} />
      </Card>
      <Button label={startNewCheckin(lang)} variant="secondary" disabled={busy} onPress={onStartNew} />
    </Rise>
  );
}

const styles = StyleSheet.create({
  finished: { gap: tokens.space[2] },
  card: { gap: tokens.space[2] },
  word: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
});
