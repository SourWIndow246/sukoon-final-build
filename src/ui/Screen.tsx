import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Text } from './Text';

type ScreenProps = {
  children: ReactNode;
  /** Let the content scroll. Leave off for screens that manage their own scrolling, like chat. */
  scroll?: boolean;
  /** A heading at the top, announced to screen readers as a heading. */
  title?: string;
  /** Which edges keep clear of the status bar and navigation bar. Defaults to all four. */
  edges?: readonly Edge[];
  testID?: string;
  /**
   * Something quiet drawn behind the top of the screen, such as `<Foliage variant="quiet" />`. It is
   * decoration: hidden from screen readers, never in the way of a finger, and not drawn at all when
   * text is large. Never use it on a red result.
   */
  backdrop?: ReactNode;
};

/** The base of every screen: safe areas, the theme background and an optional heading. */
export function Screen({ children, scroll = false, title, edges, testID, backdrop }: ScreenProps) {
  const { c, largeText } = useTheme();

  const heading =
    title === undefined ? null : (
      <Text variant="display" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
    );

  return (
    <SafeAreaView edges={edges} testID={testID} style={[styles.root, { backgroundColor: c.bg }]}>
      {backdrop === undefined || largeText ? null : (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={styles.backdrop}
          testID="screen-backdrop"
        >
          {backdrop}
        </View>
      )}
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {heading}
          {children}
        </ScrollView>
      ) : (
        <View style={styles.content}>
          {heading}
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // From the very top of the window, under the status bar, whatever the safe area leaves clear.
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  content: { flex: 1, paddingHorizontal: tokens.space[3], paddingTop: tokens.space[3] },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: tokens.space[3],
    paddingTop: tokens.space[3],
    paddingBottom: tokens.space[4],
  },
  title: { marginBottom: tokens.space[3] },
});
