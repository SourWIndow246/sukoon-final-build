import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Lang, Light } from '../domain/types';
import { say } from '../i18n/say';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LanternRow } from './art/LanternRow';
import { Text } from './Text';

type TrafficLightProps = {
  /** The chosen light. Leave it out while the chat is still going: every lamp stays unlit. */
  light?: Light;
  /** The big line beside the lamps: "Still listening…" before a result, what to do after. */
  label: string;
  /** The quieter line under it. */
  sub: string;
  /** The language of what a screen reader says around those words. */
  lang?: Lang;
  /**
   * Show the lamp coming on. Without it, a lamp that lights while this is on screen plays, and one
   * that was already lit when this opened, as from History, is simply lit.
   */
  play?: boolean;
};

/** The colour is said too, so what a screen reader says matches what the family sees. */
function spoken(light: Light | undefined, label: string, lang: Lang): string {
  if (light === undefined) {
    return say(lang, 'Traffic light: still listening', 'बत्ती: अभी सुन रहे हैं', 'Batti: abhi sun rahe hain');
  }
  const colour = {
    green: say(lang, 'green', 'हरी', 'hari'),
    yellow: say(lang, 'yellow', 'पीली', 'peeli'),
    red: say(lang, 'red', 'लाल', 'laal'),
  }[light];
  return `${say(lang, 'Traffic light', 'बत्ती', 'Batti')}: ${colour}, ${label.toLowerCase()}`;
}

/**
 * The three small lanterns pinned at the top of the care chat, and a line of words beside them. All
 * of them hang unlit until the chat ends; then the chosen one lights. The words always say what the
 * lamp says, so colour is never the only cue.
 */
export function TrafficLight({ light, label, sub, lang = 'English', play }: TrafficLightProps) {
  const { largeText } = useTheme();
  const [openedLit, setOpenedLit] = useState(light !== undefined);
  // Once the old light is put away, the next one is new.
  if (openedLit && light === undefined) setOpenedLit(false);

  return (
    <View
      accessible
      accessibilityLabel={spoken(light, label, lang)}
      accessibilityHint={sub}
      accessibilityLiveRegion="polite"
      style={largeText ? styles.stacked : styles.box}
      testID="traffic-light"
    >
      <LanternRow light={light ?? null} lang={lang} compact decorative play={play ?? !openedLit} />
      <View style={largeText ? null : styles.words}>
        <Text variant="label">{label}</Text>
        {sub === '' ? null : (
          <Text variant="caption" muted>
            {sub}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  // With big text the words get the whole width, under the lanterns.
  stacked: { gap: tokens.space[1] },
  words: { flex: 1 },
});
