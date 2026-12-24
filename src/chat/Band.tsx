import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';

const HILL = tokens.space[2];

/** The rise of the ground along the top of the band. */
const ground = (width: number) =>
  `M0 ${HILL * 0.7}C${width * 0.22} ${-HILL * 0.2} ${width * 0.42} ${HILL * 0.9} ${width * 0.62} ${HILL * 0.45}S${width * 0.9} ${HILL * 0.2} ${width} ${HILL * 0.6}V${HILL}H0Z`;

/**
 * The ground at the foot of the chat, from edge to edge and down behind the phone's own buttons: the
 * text box stands on it, or Call 112. It is outside the thread, so nothing in it can scroll away.
 */
export function Band({ children, testID }: { children: ReactNode; testID?: string }) {
  const { c, largeText } = useTheme();
  const { width } = useWindowDimensions();

  return (
    <View style={styles.band} testID={testID}>
      {largeText ? null : (
        <Svg
          width={width}
          height={HILL}
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.hill}
        >
          <Path d={ground(width)} fill={c.surface} />
        </Svg>
      )}
      <SafeAreaView edges={['bottom']} style={[styles.inside, { backgroundColor: c.surface }]}>
        {children}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  // Out past the page's own margins. It keeps its height whatever the thread needs.
  band: { marginHorizontal: -tokens.space[3], flexShrink: 0 },
  // A hair of overlap, so no line of the page shows between the two.
  hill: { marginBottom: -tokens.border.hair },
  inside: {
    paddingHorizontal: tokens.space[3],
    paddingTop: tokens.space[1],
    paddingBottom: tokens.space[2],
    gap: tokens.space[1],
  },
});
