import { useEffect, useRef, useState } from 'react';
import { Image, Modal, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDecay, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useLang } from '../i18n';
import { Problem } from '../member/Field';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { CloseIcon, ZoomInIcon, ZoomOutIcon } from '../ui/icons';
import { DECIDED, EASE_OUT } from '../ui/motion';
import { Text } from '../ui/Text';
import { useReduceMotion } from '../ui/useReduceMotion';
import { prescriptionCopy } from './prescriptionCopy';
import { CLOSE_UP, MAX_SCALE, STEP, WHOLE, closes, contained, give, reach, settle, zoomAt, type Place, type Size } from './zoom';

type PhotoViewerProps = {
  /** The photo to show, as an address an Image can show; null keeps the viewer closed. */
  uri: string | null;
  onClose: () => void;
};

const MOVE = { duration: tokens.motion.base, easing: EASE_OUT, ...DECIDED };
const SETTLE = { ...tokens.motion.settle, ...DECIDED };

/** The photo in the middle, moved and made bigger by fingers. Its position lives on the UI thread. */
function useZoom(photo: Size, view: Size, onClose: () => void) {
  const reduced = useReduceMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);
  /** Where the fingers have pulled it: ahead of what is shown when an edge gives. */
  const pulled = useSharedValue<Place>(WHOLE);
  const active = useSharedValue(0);
  const fitted = contained(photo, view);
  // Whether there is any smaller or bigger to go, for the buttons.
  const [size, setSize] = useState(1);

  const put = (to: Place) => {
    'worklet';
    x.set(reduced ? to.x : withTiming(to.x, MOVE));
    y.set(reduced ? to.y : withTiming(to.y, MOVE));
    scale.set(reduced ? to.scale : withTiming(to.scale, MOVE));
    scheduleOnRN(setSize, to.scale);
  };
  const now = () => {
    'worklet';
    return { x: x.get(), y: y.get(), scale: scale.get() };
  };
  const hold = () => {
    'worklet';
    if (active.get() === 0) {
      cancelAnimation(x);
      cancelAnimation(y);
      cancelAnimation(scale);
      pulled.set(now());
    }
    active.set((n) => n + 1);
  };
  const show = () => {
    'worklet';
    const to = give(pulled.get(), fitted, view);
    x.set(to.x);
    y.set(to.y);
    scale.set(to.scale);
  };
  /** The last finger is gone: whatever is past an edge or a limit comes back. */
  const letGo = () => {
    'worklet';
    active.set((n) => Math.max(0, n - 1));
    if (active.get() === 0) put(settle(now(), fitted, view));
  };

  const pan = usePanGesture({
    testID: 'photo-pan',
    averageTouches: true,
    minDistance: tokens.space[1],
    onActivate: hold,
    onUpdate: (event) => {
      'worklet';
      pulled.set((at) => ({ ...at, x: at.x + event.changeX, y: at.y + event.changeY }));
      show();
    },
    onDeactivate: (event) => {
      'worklet';
      active.set((n) => Math.max(0, n - 1));
      if (active.get() > 0) return;
      const at = now();
      if (at.scale <= 1 && !event.canceled && closes(pulled.get().y, event.velocityY)) {
        scheduleOnRN(onClose);
        return;
      }
      const home = settle(at, fitted, view);
      if (home.scale !== at.scale || reduced) {
        put(home);
        return;
      }
      const far = reach(fitted, view, at.scale);
      x.set(home.x === at.x ? withDecay({ velocity: event.velocityX, clamp: [-far.x, far.x], ...DECIDED }) : withSpring(home.x, { ...SETTLE, velocity: event.velocityX }));
      y.set(home.y === at.y ? withDecay({ velocity: event.velocityY, clamp: [-far.y, far.y], ...DECIDED }) : withSpring(home.y, { ...SETTLE, velocity: event.velocityY }));
    },
  });

  const pinch = usePinchGesture({
    testID: 'photo-pinch',
    onActivate: hold,
    onUpdate: (event) => {
      'worklet';
      pulled.set((at) => zoomAt(at, at.scale * event.scaleChange, event.focalX - view.width / 2, event.focalY - view.height / 2));
      show();
    },
    onDeactivate: letGo,
  });

  const twice = useTapGesture({
    testID: 'photo-double-tap',
    numberOfTaps: 2,
    onActivate: (event) => {
      'worklet';
      const at = now();
      put(at.scale > 1.05 ? WHOLE : settle(zoomAt(at, CLOSE_UP, event.x - view.width / 2, event.y - view.height / 2), fitted, view));
    },
  });

  return {
    gesture: useSimultaneousGestures(pan, pinch, twice),
    style: useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }] })),
    size,
    // From where it is going, not where it is on the way there, so two quick presses count as two.
    zoomBy: (factor: number) => put(settle(zoomAt(now(), Math.min(Math.max(size * factor, 1), MAX_SCALE), 0, 0), fitted, view)),
  };
}

function Photo({ uri, onClose }: { uri: string; onClose: () => void }) {
  const { c, largeText } = useTheme();
  const words = prescriptionCopy(useLang());
  const window = useWindowDimensions();
  const [view, setView] = useState<Size>({ width: window.width, height: window.height });
  const [photo, setPhoto] = useState<Size>({ width: 0, height: 0 });
  const [failed, setFailed] = useState(false);
  const { gesture, style, size, zoomBy } = useZoom(photo, view, onClose);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={styles.bar}>
        <Button icon={CloseIcon} label={words.close} onPress={onClose} testID="photo-viewer-close" variant="secondary" />
      </View>
      {failed ? (
        <View style={[styles.window, styles.failed]}>
          <Problem>{words.photoGone}</Problem>
        </View>
      ) : (
        <>
          <GestureDetector gesture={gesture}>
            <View
              collapsable={false}
              onLayout={(event: LayoutChangeEvent) => {
                const { width, height } = event.nativeEvent.layout;
                setView({ width, height });
              }}
              style={styles.window}
            >
              <Animated.View style={[styles.photo, style]}>
                <Image
                  accessibilityLabel={words.viewer}
                  accessibilityRole="image"
                  onError={() => setFailed(true)}
                  onLoad={(event) => setPhoto(event.nativeEvent.source)}
                  resizeMode="contain"
                  // Android would otherwise shrink the picture to the window first, and zooming would show a blur.
                  resizeMethod="scale"
                  source={{ uri }}
                  style={styles.photo}
                  testID="photo-viewer-image"
                />
              </Animated.View>
            </View>
          </GestureDetector>
          {largeText ? null : (
            <Text variant="caption" muted style={styles.hint}>
              {words.viewerHint}
            </Text>
          )}
          <View style={styles.zoom}>
            <Button icon={ZoomOutIcon} label={words.smaller} disabled={size <= 1} onPress={() => zoomBy(1 / STEP)} variant="secondary" style={styles.grow} />
            <Button icon={ZoomInIcon} label={words.bigger} disabled={size >= MAX_SCALE} onPress={() => zoomBy(STEP)} variant="secondary" style={styles.grow} />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

/**
 * One prescription photo, full screen: pinch, two taps or the buttons bring the handwriting closer, and
 * a pull down, Close or the phone's back button puts it away.
 */
export function PhotoViewer({ uri, onClose }: PhotoViewerProps) {
  const reduced = useReduceMotion();
  // The last photo stays drawn while the viewer fades out.
  const last = useRef(uri);
  useEffect(() => {
    if (uri !== null) last.current = uri;
  }, [uri]);
  const shown = uri ?? last.current;

  return (
    <Modal animationType={reduced ? 'none' : 'fade'} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent visible={uri !== null}>
      {/* A Modal is a window of its own, which the gesture root in the layout does not reach. */}
      <GestureHandlerRootView style={styles.fill}>
        {shown === null ? null : <Photo key={shown} uri={shown} onClose={onClose} />}
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { flex: 1, padding: tokens.space[3], gap: tokens.space[2] },
  bar: { alignItems: 'flex-end' },
  window: { flex: 1, marginHorizontal: -tokens.space[3], overflow: 'hidden' },
  failed: { justifyContent: 'center', paddingHorizontal: tokens.space[3] },
  photo: { width: '100%', height: '100%' },
  hint: { textAlign: 'center' },
  // Side by side while the words fit, one above the other when they do not.
  zoom: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  grow: { flexGrow: 1 },
});
