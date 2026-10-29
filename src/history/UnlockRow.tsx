import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { ChevronRight, Lock } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { usePressScale } from '../ui/motion';
import { Text } from '../ui/Text';
import { UNLOCK_FULL_HISTORY, UNLOCK_HINT } from './historyCopy';

const ICON = tokens.space[4];

/** The last row on the free plan when older check-ins are being held back: one tap to Plus. */
export function UnlockRow() {
  const { c } = useTheme();
  const router = useRouter();
  const press = usePressScale(false);

  return (
    <Animated.View style={press.style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={UNLOCK_FULL_HISTORY}
        accessibilityHint={UNLOCK_HINT}
        onPress={() => router.push('/paywall')}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[styles.row, { backgroundColor: c.bg, borderColor: c.accent }]}
        testID="history-unlock"
      >
        <Lock color={c.accent} size={ICON} />
        <View style={styles.text}>
          <Text variant="label">{UNLOCK_FULL_HISTORY}</Text>
          <Text variant="caption" muted>
            Older check-ins are saved. Plus shows them all.
          </Text>
        </View>
        <ChevronRight color={c.textMuted} size={ICON} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    padding: tokens.space[3],
    borderWidth: tokens.border.strong,
    borderStyle: 'dashed',
    borderRadius: tokens.radius.md,
  },
  text: { flex: 1, gap: tokens.space[0] },
});
