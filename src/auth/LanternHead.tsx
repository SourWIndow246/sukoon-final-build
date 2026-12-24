import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Branch, BRANCH_LINE, LogoLantern } from '../ui/art';
import { Text } from '../ui/Text';
import { Wordmark } from '../ui/Wordmark';

/** How far down from the top of the page the branch grows, and how long the lantern hangs. */
const ABOVE = tokens.space[3];
const CORD = tokens.space[5];
const LANTERN = tokens.touch * 2;

type LanternHeadProps = {
  /** Only the name and a small mark: while typing, there is no room for more. */
  small?: boolean;
  /** Let the light come on, the very first time someone opens Sukoon. */
  play?: boolean;
};

/** The top of the pages before Home: a branch, and Sukoon's own lantern hanging from it over its name. */
export function LanternHead({ small = false, play = false }: LanternHeadProps) {
  const { largeText } = useTheme();
  const { width } = useWindowDimensions();

  if (small || largeText) return <Wordmark still centered />;
  return (
    <View style={styles.head}>
      <View style={[styles.branch, { marginLeft: -width / 2 }]}>
        <Branch width={width} seed={5} />
      </View>
      <LogoLantern size={LANTERN} cord={CORD} play={play} />
      <Text variant="display">sukoon</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', paddingTop: ABOVE + BRANCH_LINE, gap: tokens.space[2] },
  branch: { position: 'absolute', top: ABOVE, left: '50%' },
});
