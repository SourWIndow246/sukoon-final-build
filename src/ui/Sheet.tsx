import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { useSpringTo } from './motion';

type SheetProps = {
  visible: boolean;
  /** Called by a tap outside the sheet and by the Android back button. */
  onClose: () => void;
  children: ReactNode;
  /** What a screen reader calls the area outside the sheet. */
  closeLabel?: string;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// The sheet comes to rest on the bottom edge, so it must never overshoot and show a gap beneath.
const SHEET_SPRING = { ...tokens.motion.arrive, overshootClamping: true };

// Animated styles run on the UI thread, so they are handed plain numbers rather than the token tree.
const SCRIM_OPACITY = tokens.opacity.scrim;

/** A panel that springs up from the bottom over a dimmed backdrop. */
export function Sheet({ visible, onClose, children, closeLabel = 'Close' }: SheetProps) {
  const { c, mode } = useTheme();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const springTo = useSpringTo();

  // 0 is fully hidden, 1 fully shown. The sheet stays mounted while it slides away.
  const progress = useSharedValue(0);
  const [mounted, setMounted] = useState(visible);
  const wasVisible = useRef(false);

  useEffect(() => {
    if (visible) {
      wasVisible.current = true;
      setMounted(true);
      progress.value = springTo(1, SHEET_SPRING);
      return;
    }
    if (!wasVisible.current) return;
    wasVisible.current = false;
    if (reduced) {
      progress.value = 0;
      setMounted(false);
    } else {
      progress.value = withSpring(0, SHEET_SPRING, (finished) => {
        if (finished) scheduleOnRN(setMounted, false);
      });
    }
  }, [visible, reduced, progress, springTo]);

  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * height }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value * SCRIM_OPACITY,
  }));

  if (!mounted) return null;

  // A dark veil in either theme: the page colour in dark, the text colour in light.
  const scrim = mode === 'dark' ? c.bg : c.text;

  return (
    <Modal
      animationType="none"
      navigationBarTranslucent
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible
    >
      <KeyboardAvoidingView behavior="padding" style={styles.root}>
        <AnimatedPressable
          accessibilityLabel={closeLabel}
          accessibilityRole="button"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: scrim }, backdropStyle]}
          testID="sheet-backdrop"
        />
        <Animated.View
          style={[
            styles.panel,
            { backgroundColor: c.surface, borderColor: c.line, maxHeight: height - tokens.space[5] * 2 },
            panelStyle,
          ]}
          testID="sheet-panel"
        >
          <View style={[styles.handle, { backgroundColor: c.textMuted }]} />
          <SafeAreaView edges={['bottom']} style={styles.body}>
            <ScrollView bounces={false} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  panel: {
    flexShrink: 1,
    borderTopLeftRadius: tokens.radius.lg,
    borderTopRightRadius: tokens.radius.lg,
    borderWidth: tokens.border.hair,
    borderBottomWidth: 0,
    paddingTop: tokens.space[2],
  },
  handle: {
    alignSelf: 'center',
    width: tokens.touch,
    height: tokens.space[0],
    borderRadius: tokens.radius.sm,
  },
  body: { flexShrink: 1 },
  content: { padding: tokens.space[4] },
});
