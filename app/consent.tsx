import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DISCLAIMER, recordConsent } from '../src/auth/consent';
import { useTheme } from '../src/theme/ThemeProvider';
import { tokens } from '../src/theme/tokens';
import { useRiseIn } from '../src/ui/motion';
import { Wordmark } from '../src/ui/Wordmark';

// Spacing steps from the tokens: 8, 24 and 32.
const GAP = tokens.space[1];
const SECTION = tokens.space[4];
const BIG = tokens.space[5];

// Shown once, as a popup, before anything else. The start-up gate (app/index.tsx) decides who sees it.
export default function Consent() {
  const { c, t, mode } = useTheme();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function agree() {
    setError(null);
    try {
      await recordConsent();
    } catch {
      setError("Couldn't save that. Please try again.");
      return;
    }
    router.replace('/'); // the gate now sees consent and sends the user on to sign in
  }

  // A popup over a dimmed page, the same way the app's other questions are asked. It has one
  // answer, so there is nothing to tap outside it and no way to close it without answering.
  const scrim = mode === 'dark' ? c.bg : c.text;
  const rise = useRiseIn(0, tokens.motion.base);
  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
      <Wordmark style={t.h1} centered markStyle={styles.brand} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: scrim, opacity: tokens.opacity.scrim }]} />
      {/* The question rises in a moment after the screen opens, while the word above it is drawn. */}
      <Animated.View
        accessibilityViewIsModal
        testID="consent-popup"
        style={[styles.popup, { backgroundColor: c.surface, borderColor: c.line, borderRadius: tokens.radius.lg }, rise]}
      >
        <Text accessibilityRole="header" style={[t.h2, styles.heading, { color: c.text }]}>
          Before you start
        </Text>
        <Text style={[t.body, { color: c.text }]}>{DISCLAIMER}</Text>

        {error !== null && (
          <Text accessibilityLiveRegion="polite" style={[t.body, styles.error, { color: c.red }]}>
            {error}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={agree}
          style={[styles.button, { backgroundColor: c.primary, borderRadius: tokens.radius.md }]}
        >
          <Text style={[t.bodyStrong, { color: c.onPrimary }]}>I understand</Text>
        </Pressable>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: SECTION, justifyContent: 'center' },
  brand: { position: 'absolute', top: BIG * 2, alignSelf: 'center' },
  popup: { padding: SECTION, borderWidth: StyleSheet.hairlineWidth, gap: GAP },
  heading: { marginBottom: GAP },
  error: { marginTop: GAP },
  button: {
    marginTop: SECTION,
    minHeight: tokens.touch,
    paddingVertical: SECTION,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
