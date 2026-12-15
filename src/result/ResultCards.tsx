import { StyleSheet, View } from 'react-native';
import { FileText } from 'lucide-react-native';

import type { Lang, TriageSuggestion } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Rise } from '../ui/Rise';
import { Text } from '../ui/Text';
import { exportForDoctor } from './resultCopy';
import { resultSections, type Section } from './resultSections';

const BULLET = tokens.space[1];

/** One line of a list: a small round bullet, then the words. A screen reader reads only the words. */
function Line({ text, bullet }: { text: string; bullet: boolean }) {
  const { c } = useTheme();

  return (
    <View style={styles.line}>
      {bullet ? <View importantForAccessibility="no" style={[styles.bullet, { backgroundColor: c.accent }]} /> : null}
      <Text style={styles.words}>{text}</Text>
    </View>
  );
}

function SectionCard({ section }: { section: Section }) {
  return (
    <Card style={styles.card}>
      <Text variant="label" accessibilityRole="header">
        {section.title}
      </Text>
      {section.items.map((item, index) => (
        <Line key={`${index}-${item}`} text={item} bullet={section.bullets} />
      ))}
    </Card>
  );
}

type ResultCardsProps = {
  suggestion: TriageSuggestion;
  /** The language the chat was in; the card titles follow it. */
  lang?: Lang;
  /** How long to hold the whole group back, so it rises once the needle has settled. */
  afterMs: number;
  onExport: () => void;
};

/**
 * Everything under the meter that explains the result: the engine's heading, then a card for each
 * part of it, then the way to export it. They rise in one after another, `afterMs` after the screen
 * opens. The engine's words are shown exactly as given.
 *
 * Returns the blocks as siblings, so the screen's own spacing sits between them.
 */
export function ResultCards({ suggestion, lang = 'English', afterMs, onExport }: ResultCardsProps) {
  const sections = resultSections(suggestion, lang);

  return (
    <>
      <Rise index={0} afterMs={afterMs} testID="result-heading">
        <Text variant="title" accessibilityRole="header">
          {suggestion.heading}
        </Text>
      </Rise>
      {sections.map((section, index) => (
        <Rise key={section.key} index={index + 1} afterMs={afterMs} testID={`result-section-${section.key}`}>
          <SectionCard section={section} />
        </Rise>
      ))}
      <Rise index={sections.length + 1} afterMs={afterMs} testID="result-export">
        <Button label={exportForDoctor(lang)} variant="secondary" icon={FileText} onPress={onExport} />
      </Rise>
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: tokens.space[2] },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[2] },
  // Level with the middle of the first line of words.
  bullet: { width: BULLET, height: BULLET, marginTop: tokens.space[1], borderRadius: BULLET / 2 },
  words: { flex: 1 },
});
