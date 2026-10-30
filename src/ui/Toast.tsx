import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { useSpringTo, useTimingTo } from './motion';
import { Text } from './Text';

type ToastApi = { show: (text: string) => void };

// How far below its resting place a toast starts. Animated styles run on the UI thread, so they
// are handed this plain number rather than the token tree.
const RISE = tokens.space[5];

const ToastContext = createContext<ToastApi | null>(null);

type Message = { id: number; text: string };

/** One toast: slides up and fades in, waits, fades out, then asks to be removed. */
function ToastBubble({ text, onDone }: { text: string; onDone: () => void }) {
  const { c } = useTheme();
  const springTo = useSpringTo();
  const timingTo = useTimingTo();

  // `lift` runs 0 to 1 as the toast rises into place; `fade` is its opacity.
  const lift = useSharedValue(0);
  const fade = useSharedValue(0);

  useEffect(() => {
    lift.value = springTo(1, tokens.motion.arrive);
    fade.value = timingTo(1, tokens.motion.base);
    const leave = setTimeout(() => {
      fade.value = timingTo(0, tokens.motion.fast);
    }, tokens.motion.toast - tokens.motion.fast);
    const gone = setTimeout(onDone, tokens.motion.toast);
    return () => {
      clearTimeout(leave);
      clearTimeout(gone);
    };
  }, [lift, fade, springTo, timingTo, onDone]);

  const style = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ translateY: (1 - lift.value) * RISE }],
  }));

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={[styles.bubble, { backgroundColor: c.hero }, style]}
      testID="toast"
    >
      <Text style={{ color: c.onHero }}>{text}</Text>
    </Animated.View>
  );
}

/** Mount once near the root, inside the ThemeProvider. Screens then call `useToast().show(...)`. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null);

  // A new message replaces the one showing: the new key starts a fresh animation and clock.
  const show = useCallback((text: string) => {
    setMessage((current) => ({ id: (current?.id ?? 0) + 1, text }));
  }, []);
  const clear = useCallback(() => setMessage(null), []);
  const api = useMemo<ToastApi>(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      <View style={styles.root}>
        {children}
        <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={styles.layer}>
          {message ? <ToastBubble key={message.id} text={message.text} onDone={clear} /> : null}
        </SafeAreaView>
      </View>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside a ToastProvider');
  return api;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  layer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: tokens.space[3],
    paddingBottom: tokens.space[3],
  },
  bubble: {
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.md,
  },
});
