import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { say, useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { snap } from './haptics';
import { CloseIcon } from './icons';
import { DECIDED, EASE_OUT, project, rubberBand } from './motion';
import { PressableScale } from './PressableScale';
import { Text } from './Text';
import { useReduceMotion } from './useReduceMotion';

type SheetProps = {
  visible: boolean;
  /** Called by the Close button, a tap outside, a pull down and the Android back button. */
  onClose: () => void;
  children: ReactNode;
  /** The heading, beside the Close button. A screen reader starts here once the sheet is open. */
  title?: string;
  /** What the Close button says. Defaults to "Close" in the language of the app. */
  closeLabel?: string;
  /** False while the sheet is busy: it can then not be closed or pulled away. */
  dismissable?: boolean;
  /** Names the gesture for tests. */
  testID?: string;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Animated styles and gestures run on the UI thread, so they are handed plain values rather than
// the token tree.
const SCRIM_OPACITY = tokens.opacity.scrim;
/** Opening, nobody's finger is on it, so it comes to rest without a bounce. */
const OPEN = { ...tokens.motion.sheet, overshootClamping: true, ...DECIDED };
/** Let go of short of closing, it goes back with whatever swing the finger gave it. */
const LET_GO = { ...tokens.motion.sheet, ...DECIDED };
const LEAVE = { duration: tokens.motion.base, easing: EASE_OUT, ...DECIDED };
/** More of the panel below its lower edge, so pulling it up never shows a gap under it. */
const SKIRT = tokens.touch * 2;
/** How far a finger moves before it is a pull and not a tap. */
const PULL = tokens.space[1];

type Grip = {
  /** How far away the sheet is: 0 in place, 1 just out of sight, a little below 0 pulled up. */
  away: SharedValue<number>;
  panelHeight: SharedValue<number>;
  enabled: boolean;
  reduced: boolean;
  onFling: () => void;
  onGone: () => void;
  testID: string;
};

/** A finger pulling the sheet: it follows one to one, and where it was heading decides what is next. */
function usePull({ away, panelHeight, enabled, reduced, onFling, onGone, testID }: Grip) {
  const from = useSharedValue(0);
  return usePanGesture({
    enabled,
    testID,
    activeOffsetY: [-PULL, PULL],
    onActivate: () => {
      cancelAnimation(away);
      from.set(away.get());
    },
    onUpdate: (event) => {
      const height = panelHeight.get();
      const y = from.get() * height + event.translationY;
      away.set((y >= 0 ? y : rubberBand(y, SKIRT)) / height);
    },
    onDeactivate: (event) => {
      const height = panelHeight.get();
      const heading = away.get() * height + project(event.velocityY);
      const velocity = event.velocityY / height;
      scheduleOnRN(snap);
      if (!event.canceled && heading > height / 2) {
        scheduleOnRN(onFling);
        if (reduced) {
          away.set(1);
          scheduleOnRN(onGone);
        } else {
          away.set(
            withSpring(1, { ...OPEN, velocity }, (finished) => {
              if (finished) scheduleOnRN(onGone);
            }),
          );
        }
      } else {
        away.set(reduced ? 0 : withSpring(0, { ...LET_GO, velocity }));
      }
    },
  });
}

/**
 * A panel that comes up from the bottom over a dimmed page. It can be pulled down by its top (and,
 * when everything in it fits, by any part of it), flicked away, closed with its button, by a tap
 * outside or with the phone's back button.
 */
export function Sheet({
  visible,
  onClose,
  children,
  title,
  closeLabel,
  dismissable = true,
  testID = 'sheet',
}: SheetProps) {
  const { c, icon, mode } = useTheme();
  const lang = useLang();
  const { height } = useWindowDimensions();
  const reduced = useReduceMotion();

  const away = useSharedValue(1);
  // Until the panel has been measured it is taken to be as tall as the window, which keeps it out
  // of sight; from then on it travels only its own height, so it is seen at once.
  const panelHeight = useSharedValue(height);

  const [mounted, setMounted] = useState(visible);
  const wasVisible = useRef(false);
  // A finger has sent the sheet away: it is `going`, then `gone` once it is out of sight.
  const [fling, setFling] = useState<'none' | 'going' | 'gone'>('none');

  const heading = useRef<ComponentRef<typeof View>>(null);
  const readHeading = useCallback(() => {
    if (heading.current) AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
  }, []);

  const open = useCallback(() => {
    if (reduced) {
      away.set(0);
    } else {
      away.set(
        withSpring(0, OPEN, (finished) => {
          if (finished) scheduleOnRN(readHeading);
        }),
      );
    }
  }, [reduced, away, readHeading]);

  useEffect(() => {
    if (visible) {
      wasVisible.current = true;
      setMounted(true);
      setFling('none');
      open();
      return;
    }
    if (!wasVisible.current) return;
    wasVisible.current = false;
    if (fling !== 'none') return; // it is on its way out already; the effect below removes it
    if (reduced) {
      away.set(1);
      setMounted(false);
    } else {
      away.set(
        withTiming(1, LEAVE, (finished) => {
          if (finished) scheduleOnRN(setMounted, false);
        }),
      );
    }
    // Only opening and closing start this; a fling in progress is looked at, not waited for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduced, away, open]);

  useEffect(() => {
    if (fling !== 'gone') return;
    setFling('none');
    if (visible) open(); // the screen did not want it closed just now, so it comes back
    else setMounted(false);
  }, [fling, visible, open]);

  // With reduce motion nothing finishes that could move the reader on, so it is done once drawn.
  useEffect(() => {
    if (mounted && visible && reduced) readHeading();
  }, [mounted, visible, reduced, readHeading]);

  const onFling = useCallback(() => {
    setFling('going');
    onClose();
  }, [onClose]);
  const onGone = useCallback(() => setFling('gone'), []);

  // Whether everything in the sheet is on show, so that a pull on it cannot mean "scroll".
  const [room, setRoom] = useState(0);
  const [needed, setNeeded] = useState(0);
  const fits = needed <= room;

  const grip = { away, panelHeight, reduced, onFling, onGone };
  const canPull = visible && dismissable && fling === 'none';
  const pullTop = usePull({ ...grip, enabled: canPull, testID: `${testID}-pull` });
  const pullBody = usePull({ ...grip, enabled: canPull && fits, testID: `${testID}-pull-body` });

  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: away.get() * panelHeight.get() }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: (1 - Math.min(Math.max(away.get(), 0), 1)) * SCRIM_OPACITY,
  }));

  if (!mounted) return null;

  const close = () => {
    if (dismissable) onClose();
  };
  // A dark veil in either theme: the housing the lamps hang in is the darkest green there is.
  const scrim = mode === 'dark' ? c.lantern : c.text;

  return (
    <Modal
      animationType="none"
      navigationBarTranslucent
      onRequestClose={close}
      statusBarTranslucent
      transparent
      visible
    >
      {/* A Modal is a window of its own, which the gesture root in the layout does not reach. */}
      <GestureHandlerRootView style={styles.fill}>
        <KeyboardAvoidingView behavior="padding" style={styles.root}>
          <AnimatedPressable
            // For a finger only: a screen reader has the Close button, and meets the heading first.
            accessible={false}
            importantForAccessibility="no"
            onPress={close}
            style={[StyleSheet.absoluteFill, { backgroundColor: scrim }, backdropStyle]}
            testID="sheet-backdrop"
          />
          <Animated.View
            onLayout={(event) => {
              if (event.nativeEvent.layout.height > 0) panelHeight.set(event.nativeEvent.layout.height);
            }}
            style={[
              styles.panel,
              { backgroundColor: c.surface, maxHeight: height - tokens.space[5] * 2 },
              panelStyle,
            ]}
            testID="sheet-panel"
          >
            <View style={[styles.skirt, { backgroundColor: c.surface }]} />
            <GestureDetector gesture={pullTop}>
              <View collapsable={false} style={styles.top}>
                <View style={[styles.handle, { backgroundColor: c.outline }]} />
                <View style={styles.titleRow}>
                  {title === undefined ? (
                    <View style={styles.title} />
                  ) : (
                    <View ref={heading} accessible accessibilityLabel={title} accessibilityRole="header" style={styles.title}>
                      <Text variant="title">{title}</Text>
                    </View>
                  )}
                  <PressableScale
                    small
                    accessibilityLabel={closeLabel ?? say(lang, 'Close', 'बंद करें', 'Band karein')}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !dismissable }}
                    disabled={!dismissable}
                    onPress={close}
                    style={styles.close}
                  >
                    <CloseIcon color={dismissable ? c.text : c.textMuted} size={icon.medium} />
                  </PressableScale>
                </View>
              </View>
            </GestureDetector>
            <GestureDetector gesture={pullBody}>
              <View collapsable={false} style={styles.body}>
                <SafeAreaView edges={['bottom']} style={styles.body}>
                  <ScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                    onContentSizeChange={(_width, tall) => setNeeded(Math.floor(tall))}
                    onLayout={(event) => setRoom(Math.ceil(event.nativeEvent.layout.height))}
                    overScrollMode="never"
                    style={styles.scroll}
                  >
                    {children}
                  </ScrollView>
                </SafeAreaView>
              </View>
            </GestureDetector>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { flex: 1, justifyContent: 'flex-end' },
  panel: { flexShrink: 1, ...leafCorner('sheet') },
  skirt: { position: 'absolute', left: 0, right: 0, bottom: -SKIRT, height: SKIRT },
  top: { paddingTop: tokens.space[1] },
  handle: {
    alignSelf: 'center',
    width: tokens.touch,
    height: tokens.space[0],
    borderRadius: tokens.radius.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space[1],
    paddingLeft: tokens.space[4],
    paddingRight: tokens.space[1],
  },
  title: { flex: 1, paddingTop: tokens.space[1] },
  close: { width: tokens.touch, height: tokens.touch, alignItems: 'center', justifyContent: 'center' },
  body: { flexShrink: 1 },
  scroll: { flexGrow: 0 },
  content: {
    paddingTop: tokens.space[1],
    paddingHorizontal: tokens.space[4],
    paddingBottom: tokens.space[4],
  },
});
