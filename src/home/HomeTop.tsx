import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Branch, LogoLantern, BRANCH_LINE } from '../ui/art';
import { markHeight } from '../ui/art/mark';
import { Text } from '../ui/Text';
import { Wordmark } from '../ui/Wordmark';
import { ThemeToggle } from './ThemeToggle';

const LANTERN = tokens.touch * 1.6;
const CORD = tokens.touch;
/** How far the branch reaches in from the right edge of the screen. */
const REACH = tokens.touch * 2.75;
/** From the lantern to the edge of the screen. */
const FROM_EDGE = tokens.space[4];

type HomeTopProps = {
  /** The page's own question or welcome, beside the lantern. Left out until it is known which. */
  title?: string;
  /** One line under it. */
  sub?: string;
  /** Let the lantern come on: only on the first day. */
  play?: boolean;
};

/**
 * The top of Home: Sukoon's name, the sun or moon, and the question, with the logo hung up as a lantern
 * beside them. With large text the words take the whole width and the logo is only the small mark.
 */
export function HomeTop({ title, sub, play }: HomeTopProps) {
  const { largeText } = useTheme();

  return (
    <View style={[styles.top, title === undefined && !largeText && styles.clear]}>
      {largeText ? null : (
        <View style={styles.hang}>
          <Branch width={REACH} seed={2} ends="right" />
          <View style={styles.lantern}>
            <LogoLantern size={LANTERN} cord={CORD} play={play} />
          </View>
        </View>
      )}
      <View style={[styles.name, largeText && styles.apart]}>
        {largeText ? <Wordmark still /> : <Text variant="display">sukoon</Text>}
        <ThemeToggle />
      </View>
      {title === undefined ? null : (
        <View style={largeText ? null : styles.beside}>
          <Text variant="display" accessibilityRole="header">
            {title}
          </Text>
          {sub === undefined ? null : <Text muted>{sub}</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { gap: tokens.space[2] },
  // With no words beside it, what comes next still starts below the lantern.
  clear: { minHeight: BRANCH_LINE + CORD + markHeight(LANTERN) },
  // Out to the edge of the screen, past the page's margin.
  hang: { position: 'absolute', top: -tokens.space[1], right: -tokens.space[3], width: REACH },
  lantern: { position: 'absolute', top: BRANCH_LINE, right: FROM_EDGE },
  name: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  apart: { justifyContent: 'space-between' },
  beside: { marginRight: LANTERN + FROM_EDGE, gap: tokens.space[0] },
});
