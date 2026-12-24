import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import type { ButtonIcon } from './Button';
import { failure, success } from './haptics';
import { CheckIcon, InfoIcon, WarningIcon } from './icons';
import { DECIDED, EASE_OUT, project, rubberBand, useTimingTo } from './motion';
import { PressableScale } from './PressableScale';
import { Text } from './Text';
import { useReduceMotion } from './useReduceMotion';

/** What a message is about: something that worked, something that did not, or just something to know. */
export type ToastKind = 'success' | 'error' | 'info';

type ToastOptions = {
  /**
   * For a message a person must not miss: it stays until it is closed, with a button to do so. The
   * words that matter most still belong on the screen itself.
   */
  stays?: boolean;
  /** What that button says. "OK" is the same in all three languages. */
  closeLabel?: string;
};

type ToastApi = {
  /** Shows a message at the top of the screen, in place of any that is showing. */
  show: (text: string, kind?: ToastKind, options?: ToastOptions) => void;
  /** Takes the message away now. */
  hide: () => void;
};

const ICONS: Record<ToastKind, ButtonIcon> = { success: CheckIcon, error: WarningIcon, info: InfoIcon };

// How far above its resting place a toast starts, and how far off a flicked one goes. Animated
// styles and gestures run on the UI thread, so they are handed plain numbers.
const RISE = tokens.space[5];
const AWAY = tokens.touch * 2;
const PULL = tokens.space[1];
const FAST = tokens.motion.fast;
const SETTLE = { ...tokens.motion.settle, ...DECIDED };
const LEAVE = { duration: FAST, easing: EASE_OUT, ...DECIDED };

const ToastContext = createContext<ToastApi | null>(null);

type Message = { id: number; text: string; kind: ToastKind; stays: boolean; closeLabel: string };

/** Long messages stay longer: a slow reader has to get to the end. */
const readingTime = (text: string) => tokens.motion.toast + text.length * tokens.motion.toastPerLetter;

/**
 * The message: comes down from the top edge, waits, and goes back the way it came. A new message
 * changes the words in place and starts the wait again. A finger on it stops the clock; a flick up
 * sends it off.
 */
function ToastBubble({ message, onGone }: { message: Message; onGone: () => void }) {
  const { c, icon } = useTheme();
  const reduced = useReduceMotion();
  const timingTo = useTimingTo();
  const { id, text, kind, stays, closeLabel } = message;

  const lift = useSharedValue(reduced ? 0 : -RISE);
  const fade = useSharedValue(reduced ? 1 : 0);
  const words = useSharedValue(1);
  const sent = useSharedValue(false);

  const clock = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wait = useCallback((ms: number, then: () => void) => {
    clearTimeout(clock.current);
    clock.current = setTimeout(then, ms);
  }, []);

  // Once it is on its way out, a finger no longer stops the clock: that is now what takes it away.
  const leaving = useRef(false);
  const goAfter = useCallback(
    (ms: number) => {
      leaving.current = true;
      wait(ms, onGone);
    },
    [wait, onGone],
  );

  const leave = useCallback(() => {
    if (leaving.current) return;
    fade.set(timingTo(0, FAST));
    lift.set(timingTo(-RISE, FAST));
    goAfter(reduced ? 0 : FAST);
  }, [fade, lift, timingTo, goAfter, reduced]);

  // Android can be told that someone needs longer to read or to act; it answers a little later.
  const time = useRef(readingTime(text));
  const startClock = useCallback(() => {
    if (!stays && !leaving.current) wait(time.current, leave);
  }, [stays, wait, leave]);

  const first = useRef(true);
  useEffect(() => {
    let current = true;
    time.current = readingTime(text);
    sent.set(false);
    leaving.current = false;
    lift.set(timingTo(0, tokens.motion.base));
    fade.set(timingTo(1, tokens.motion.base));
    if (!first.current && !reduced) {
      words.set(0);
      words.set(withTiming(1, LEAVE));
    }
    first.current = false;
    clearTimeout(clock.current);
    startClock();
    if (!stays) {
      void Promise.resolve(AccessibilityInfo.getRecommendedTimeoutMillis?.(time.current)).then(
        (longer) => {
          if (!current || typeof longer !== 'number' || longer <= time.current) return;
          time.current = longer;
          startClock();
        },
        () => undefined, // the phone cannot say: the time from the length of the words stands
      );
    }
    return () => {
      current = false;
      clearTimeout(clock.current);
    };
    // A new message is a new id, even when it says the same thing again.
  }, [id, text, stays, reduced, lift, fade, words, sent, timingTo, startClock]);

  const hold = useCallback(() => {
    if (!leaving.current) clearTimeout(clock.current);
  }, []);
  const flicked = useCallback(() => goAfter(reduced ? 0 : FAST), [goAfter, reduced]);

  const pan = usePanGesture({
    testID: 'toast-pull',
    activeOffsetY: [-PULL, PULL],
    onBegin: () => {
      scheduleOnRN(hold);
    },
    onUpdate: (event) => {
      const y = event.translationY;
      lift.set(y <= 0 ? y : rubberBand(y, RISE));
    },
    onDeactivate: (event) => {
      if (!event.canceled && lift.get() + project(event.velocityY) < -RISE) {
        sent.set(true);
        fade.set(reduced ? 0 : withTiming(0, LEAVE));
        if (!reduced) lift.set(withTiming(lift.get() - AWAY, LEAVE));
        scheduleOnRN(flicked);
      } else {
        lift.set(reduced ? 0 : withSpring(0, SETTLE));
      }
    },
    // Also after a touch that never became a pull.
    onFinalize: () => {
      if (!sent.get()) scheduleOnRN(startClock);
    },
  });

  const style = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ translateY: lift.value }],
  }));
  const wordsStyle = useAnimatedStyle(() => ({ opacity: words.value }));

  const Icon = ICONS[kind];
  // Not lamp red: that colour says how ill someone is, and nothing else.
  const [edge, mark] = kind === 'error' ? [c.text, c.text] : [c.outline, c.accent];

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        accessibilityLiveRegion={kind === 'error' ? 'assertive' : 'polite'}
        style={[styles.bubble, { backgroundColor: c.raised, borderColor: edge }, style]}
        testID="toast"
      >
        <Icon color={mark} size={icon.medium} />
        <Animated.View style={[styles.words, wordsStyle]}>
          <Text>{text}</Text>
        </Animated.View>
        {stays ? (
          <PressableScale
            accessibilityLabel={closeLabel}
            accessibilityRole="button"
            onPress={leave}
            style={[styles.close, { borderColor: c.accent }]}
          >
            <Text variant="label" style={{ color: c.accent }}>
              {closeLabel}
            </Text>
          </PressableScale>
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * Mount once near the root, inside the ThemeProvider. Screens then call `useToast().show(...)`.
 * Messages come in under the status bar, where they never cover the tabs, Send or the keyboard.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null);

  const show = useCallback((text: string, kind: ToastKind = 'info', options: ToastOptions = {}) => {
    if (kind === 'success') success();
    if (kind === 'error') failure();
    const { stays = false, closeLabel = 'OK' } = options;
    setMessage((current) => ({ id: (current?.id ?? 0) + 1, text, kind, stays, closeLabel }));
  }, []);
  const hide = useCallback(() => setMessage(null), []);
  const api = useMemo<ToastApi>(() => ({ show, hide }), [show, hide]);

  return (
    <ToastContext.Provider value={api}>
      <View style={styles.root}>
        {children}
        {message === null ? null : (
          // The layer is only as tall as the message, so the rest of the screen stays free. It
          // brings its own gesture root, because it sits outside the one in the layout.
          <GestureHandlerRootView pointerEvents="box-none" style={styles.layer}>
            <SafeAreaView edges={['top', 'left', 'right']} pointerEvents="box-none" style={styles.edge}>
              <ToastBubble message={message} onGone={hide} />
            </SafeAreaView>
          </GestureHandlerRootView>
        )}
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
  layer: { position: 'absolute', left: 0, right: 0, top: 0 },
  edge: { alignItems: 'center', paddingHorizontal: tokens.space[3], paddingTop: tokens.space[1] },
  bubble: {
    width: '100%',
    maxWidth: tokens.touch * 10,
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    borderWidth: tokens.border.strong,
    ...leafCorner('button'),
  },
  words: { flex: 1 },
  close: {
    minWidth: tokens.touch,
    minHeight: tokens.touch,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.space[2],
    borderWidth: tokens.border.strong,
    ...leafCorner('chip'),
  },
});
