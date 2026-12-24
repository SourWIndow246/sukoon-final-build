import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AI_RESULT_TAG } from '../ai/aiCopy';
import { lightHeadline, lightLabel } from '../domain/lightWords';
import type { Lang, TriageSuggestion } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LanternRow, Twig } from '../ui/art';
import { Text } from '../ui/Text';
import { PRACTICE_RESULT, listeningLabel, progressLabel, progressShort } from './chatCopy';

type ChatStatusProps = {
  lang: Lang;
  result: TriageSuggestion | undefined;
  answered: number;
  /** 0 until the first question is known: then there is no twig and no count. */
  expected: number;
  /** The result has just come, so the lantern may be seen lighting. */
  play: boolean;
  /** It can only be read: nobody is listening, and nothing more will be asked. */
  readonly?: boolean;
};

/** From this height there is room for the twig to have the whole width to itself. */
const ROOMY = 740;

/**
 * Where the check-in is: three small lanterns, unlit until there is a result, and a twig that opens a
 * leaf for each answer. A screen reader hears it as one thing, and hears it at once when a light comes on.
 */
export function ChatStatus({ lang, result, answered, expected, play, readonly = false }: ChatStatusProps) {
  const { largeText } = useTheme();
  const { height } = useWindowDimensions();
  const roomy = height >= ROOMY;
  const light = result?.light ?? null;

  const waiting = readonly ? lightLabel(null, lang) : listeningLabel(lang);
  const headline = light === null ? waiting : lightHeadline(light, lang);
  const tag = result === undefined ? null : result.practice ? PRACTICE_RESULT : AI_RESULT_TAG;
  const progress = light !== null || readonly || expected === 0 ? null : progressLabel(lang, answered, expected);
  const under = tag ?? progress;
  const name = light === null ? null : lightLabel(light, lang);
  const spoken = [name === headline ? null : name, headline, under].filter((part) => part !== null).join('. ');

  // The leaves are a picture of the count beside them: large text has the count alone.
  const twig = progress === null || largeText ? null : <Twig done={answered} total={expected} />;

  return (
    <View
      accessible
      accessibilityLabel={spoken}
      accessibilityLiveRegion={light === null ? 'none' : light === 'red' ? 'assertive' : 'polite'}
      testID="chat-status"
    >
      <View style={largeText ? styles.stacked : styles.row}>
        <LanternRow light={light} lang={lang} compact play={play} decorative />
        <View style={largeText ? null : styles.words}>
          <Text variant="label">{headline}</Text>
          {under === null ? null : (
            <Text variant="caption" muted>
              {twig === null || roomy ? under : progressShort(lang, answered, expected)}
            </Text>
          )}
          {roomy ? null : twig}
        </View>
      </View>
      {roomy ? twig : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  stacked: { gap: tokens.space[1] },
  words: { flex: 1 },
});
