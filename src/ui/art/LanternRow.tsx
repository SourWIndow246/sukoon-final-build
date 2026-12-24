import { memo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { lightLabel } from '../../domain/lightWords';
import type { Lang, Light } from '../../domain/types';
import { say } from '../../i18n/say';
import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { Text } from '../Text';
import { Branch, BRANCH_LINE } from './Branch';
import { Lantern } from './Lantern';

type LanternRowProps = {
  /** The chosen light, or null while there is none: every lantern hangs unlit. */
  light: Light | null;
  /** The language of the words under the lanterns: the chat's, on a result. */
  lang: Lang;
  /** Small, on its own short branch and without words, for the top of the chat. */
  compact?: boolean;
  /** Show the light coming on. Leave it out when the result is only being looked at again. */
  play?: boolean;
  /** What a screen reader says for the picture, such as what to do now. Without it, the light's name. */
  label?: string;
  /** Have a screen reader say it when it appears or changes, at once if it is red. One per screen. */
  announce?: boolean;
  /** Silent, and no stop of its own: for inside something that already says what the light is. */
  decorative?: boolean;
};

/** Left to right, as people know them from the road. The order never changes. */
export const LIGHTS: readonly Light[] = ['green', 'yellow', 'red'];

// Sizes in dp, from the touch size so they stay in step with everything else.
const HANGING = { size: tokens.touch * 1.5, cord: tokens.space[3] };
const CHOSEN = { size: tokens.touch * 2.25, cord: tokens.space[5] };
const COMPACT = { size: tokens.touch, cord: tokens.space[1] };
// With big text each lantern has its own line, small enough to leave the words most of the width.
const LINE = { size: tokens.touch, cord: 0 };
const CHOSEN_LINE = { size: tokens.touch * 1.5, cord: 0 };
const COMPACT_WIDTH = COMPACT.size * LIGHTS.length;

/** What a screen reader says for the whole row. */
function spoken(light: Light | null, lang: Lang): string {
  if (light === null) {
    return say(lang, 'Three lamps, none lit yet', 'तीन बत्तियाँ, अभी कोई नहीं जली', 'Teen battiyan, abhi koi nahi jali');
  }
  return lightLabel(light, lang);
}

/**
 * The three lamps hanging from a branch: home, watch, hospital. The chosen one is lit, bigger, and
 * its word is the bold one, so the colour is never the only thing that says it. With big text they
 * go one under another, the lit one first, each with its word beside it.
 */
export const LanternRow = memo(function LanternRow({
  light,
  lang,
  compact = false,
  play = false,
  label,
  announce = false,
  decorative = false,
}: LanternRowProps) {
  const { width: windowWidth } = useWindowDimensions();
  const { largeText } = useTheme();
  const lines = largeText && !compact;
  const order = lines && light !== null ? [light, ...LIGHTS.filter((name) => name !== light)] : LIGHTS;
  const hangs = (chosen: boolean) => {
    if (compact) return COMPACT;
    if (lines) return chosen ? CHOSEN_LINE : LINE;
    return chosen ? CHOSEN : HANGING;
  };

  return (
    <View
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : 'image'}
      accessibilityLabel={decorative ? undefined : (label ?? spoken(light, lang))}
      accessibilityLiveRegion={announce && !decorative ? (light === 'red' ? 'assertive' : 'polite') : undefined}
      style={compact ? styles.compact : styles.row}
      testID="lantern-row"
    >
      <View style={lines ? styles.lines : styles.lanterns} testID="lantern-lines">
        {order.map((name) => {
          const chosen = name === light;
          const { size, cord } = hangs(chosen);
          const lantern = <Lantern light={name} lit={chosen} size={size} cord={cord} play={play} />;
          const word = (
            <Text variant={chosen ? 'label' : 'caption'} style={lines ? styles.lineWord : styles.word}>
              {lightLabel(name, lang)}
            </Text>
          );
          if (lines) {
            return (
              <View key={name} style={[styles.line, chosen ? null : styles.otherSlot]}>
                <View style={styles.lineLantern}>{lantern}</View>
                {word}
              </View>
            );
          }
          return (
            <View key={name} style={[compact ? null : styles.slot, chosen ? (compact ? null : styles.chosenSlot) : styles.otherSlot]}>
              {lantern}
              {compact ? null : word}
            </View>
          );
        })}
      </View>
      {/* A full row's branch runs the width of the screen, past the page's own margins. */}
      {lines ? null : (
        <View pointerEvents="none" style={styles.branch}>
          <Branch
            width={compact ? COMPACT_WIDTH + tokens.space[4] : windowWidth}
            seed={compact ? 4 : 2}
            ends={compact ? 'free' : 'across'}
          />
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch' },
  compact: { width: COMPACT_WIDTH },
  branch: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', zIndex: 1 },
  lanterns: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: BRANCH_LINE, zIndex: 0 },
  slot: { flex: 1, alignItems: 'center', gap: tokens.space[0] },
  chosenSlot: { flex: 1.35 },
  // Over the chosen one, so its glow never washes over their lamps or words.
  otherSlot: { zIndex: 1 },
  word: { textAlign: 'center' },
  lines: { flexDirection: 'column', gap: tokens.space[1] },
  line: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  // One width for all, so the words start under one another.
  lineLantern: { width: CHOSEN_LINE.size, alignItems: 'center' },
  lineWord: { flex: 1 },
});
