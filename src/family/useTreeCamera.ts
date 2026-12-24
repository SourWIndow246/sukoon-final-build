// Moves the tree: fingers, momentum, edges that give, and flights to a person or to the whole family.
// Position and scale live on the UI thread; React only hears when different squares have to be drawn.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import {
  cancelAnimation,
  useAnimatedReaction,
  useSharedValue,
  withDecay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { tokens } from '../theme/tokens';
import { snap } from '../ui/haptics';
import { DECIDED, EASE_IN_OUT, EASE_OUT } from '../ui/motion';
import { useReduceMotion } from '../ui/useReduceMotion';
import type { Box } from './banyan';
import {
  CLOSE_UP, give, giveScale, isFlick, MAX_SCALE, minScale, rangeX, rangeY, settle, STEP, ungive, wholeTree, zoomAt,
  type Camera, type Insets, type Size,
} from './camera';
import { drawnAt, drawnFor, sameDrawn, type Drawn } from './drawn';

const FLIGHT = { duration: tokens.motion.tab, easing: EASE_IN_OUT, ...DECIDED };
const BACK = { duration: tokens.motion.base, easing: EASE_OUT, ...DECIDED };
const SETTLE = { ...tokens.motion.settle, ...DECIDED };
/** How far a finger moves before it moves the tree, so a shaky tap is still a tap. */
const DRAG = tokens.space[2];

/** Where to go, worked out again when the window changes size on the way there. */
export type Goal = (view: Size) => Camera;

export type TreeCamera = {
  x: SharedValue<number>;
  y: SharedValue<number>;
  scale: SharedValue<number>;
  view: Size;
  drawn: Drawn;
  gesture: ReturnType<typeof useSimultaneousGestures>;
  onLayout: (event: LayoutChangeEvent) => void;
  /** Where it is now. For handlers, not while rendering. */
  now: () => Camera;
  /** Where it would lie in a window of this size if nothing else happened. */
  rest: Goal;
  flyTo: (to: Goal) => void;
  /** Stays where it is, but goes there if the window changes size before a finger touches it. */
  aim: (to: Goal) => void;
  bigger: () => void;
  smaller: () => void;
  whole: () => void;
  /** In on this point of the window or, when it is close already, back out to everybody. */
  toggleAt: (x: number, y: number) => void;
};

type Tree = {
  /** The whole picture, from (0, 0). */
  content: Size;
  /** What "the whole tree" shows. */
  box: Box;
  /** Where there is anything to draw. */
  area: Box;
  insets: Insets;
  /** Where it opens, once the window is known. */
  start: (view: Size) => Camera;
};

export function useTreeCamera({ content, box, area, insets, start }: Tree): TreeCamera {
  const reduced = useReduceMotion();
  const window = useWindowDimensions();
  // A fair guess until the window is measured, which is before anything is seen.
  const [view, setView] = useState<Size>(() => ({ width: window.width, height: Math.round(window.height * 0.6) }));
  const [first] = useState(() => start(view));

  const x = useSharedValue(first.x);
  const y = useSharedValue(first.y);
  const scale = useSharedValue(first.scale);
  /** Where the fingers have pulled it: ahead of what is shown when an edge gives. */
  const pulled = useSharedValue<Camera>(first);
  const focal = useSharedValue({ x: 0, y: 0 });
  const speed = useSharedValue({ x: 0, y: 0 });
  const panning = useSharedValue(false);
  const pinching = useSharedValue(false);
  const flying = useSharedValue(false);
  /** Nobody has moved it yet, so it can still open somewhere better. */
  const untouched = useRef(true);
  const moved = useSharedValue(false);
  /** How often a finger has come down. A finger ends whatever it was on its way to. */
  const touches = useSharedValue(0);
  const goal = useRef<{ to: Goal; touch: number } | null>(null);

  const [drawn, setDrawn] = useState(() => drawnAt(first, view, area));
  const shown = useSharedValue(drawn);

  const smallest = useMemo(() => minScale(box, view, insets), [box, view, insets]);

  useAnimatedReaction(
    () => (flying.get() ? null : drawnAt({ x: x.get(), y: y.get(), scale: scale.get() }, view, area, shown.get())),
    (next) => {
      if (next === null || sameDrawn(next, shown.get())) return;
      shown.set(next);
      scheduleOnRN(setDrawn, next);
    },
  );

  const place = useCallback(
    (to: Camera) => {
      const next = drawnAt(to, view, area);
      setDrawn(next);
      scheduleOnUI(() => {
        'worklet';
        cancelAnimation(x);
        cancelAnimation(y);
        cancelAnimation(scale);
        flying.set(false);
        shown.set(next);
        x.set(to.x);
        y.set(to.y);
        scale.set(to.scale);
      });
    },
    [view, area, x, y, scale, flying, shown],
  );

  const now = useCallback(() => ({ x: x.get(), y: y.get(), scale: scale.get() }), [x, y, scale]);

  const fly = useCallback(
    (to: Camera) => {
      untouched.current = false;
      if (reduced) {
        place(to);
        return;
      }
      const ready = drawnFor(now(), to, view, area);
      setDrawn(ready);
      scheduleOnUI(() => {
        'worklet';
        shown.set(ready);
        flying.set(true);
        // All three share one clock and one curve, so the way there is a straight line.
        x.set(withTiming(to.x, FLIGHT));
        y.set(withTiming(to.y, FLIGHT));
        scale.set(
          withTiming(to.scale, FLIGHT, (finished) => {
            'worklet';
            if (finished) flying.set(false);
          }),
        );
      });
    },
    [reduced, place, now, view, area, shown, flying, x, y, scale],
  );

  const aim = useCallback(
    (to: Goal) => {
      goal.current = { to, touch: touches.get() };
    },
    [touches],
  );

  const flyTo = useCallback(
    (to: Goal) => {
      aim(to);
      fly(to(view));
    },
    [aim, fly, view],
  );

  // A new size of the window (the first measure, a turned phone, the panel growing) carries on to where
  // it was going, or opens again when nobody has touched it, or keeps the place.
  const startRef = useRef(start);
  startRef.current = start;
  const rest = useCallback(
    (to: Size) => (untouched.current && !moved.get() ? startRef.current(to) : settle(now(), content, to)),
    [content, now, moved],
  );
  const measured = useRef(view);
  useEffect(() => {
    if (measured.current === view) return;
    measured.current = view;
    const going = goal.current !== null && goal.current.touch === touches.get() ? goal.current.to : null;
    if (going !== null && !untouched.current) fly(going(view));
    else place((going ?? rest)(view));
  }, [view, place, fly, rest, touches]);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width <= 0 || height <= 0) return;
    setView((before) => (before.width === width && before.height === height ? before : { width, height }));
  }, []);

  // ---- fingers ----

  /** A finger is on it: it stops where it is. */
  const hold = () => {
    'worklet';
    touches.set((n) => n + 1);
    cancelAnimation(x);
    cancelAnimation(y);
    cancelAnimation(scale);
    flying.set(false);
  };

  const take = () => {
    'worklet';
    moved.set(true);
    if (panning.get() || pinching.get()) return;
    const s = scale.get();
    pulled.set({
      x: ungive(x.get(), rangeX(content, view, s), view.width),
      y: ungive(y.get(), rangeY(content, view, s), view.height),
      scale: s,
    });
  };

  const follow = () => {
    'worklet';
    const to = pulled.get();
    const s = giveScale(to.scale, smallest, MAX_SCALE);
    const at = s === to.scale ? to : zoomAt(to, s, focal.get().x, focal.get().y);
    x.set(give(at.x, rangeX(content, view, s), view.width));
    y.set(give(at.y, rangeY(content, view, s), view.height));
    scale.set(s);
  };

  /** The last finger is gone: carry on, or come back inside. */
  const letGo = () => {
    'worklet';
    if (panning.get() || pinching.get() || flying.get()) return;
    const at = { x: x.get(), y: y.get(), scale: scale.get() };
    const { x: vx, y: vy } = speed.get();
    speed.set({ x: 0, y: 0 });

    const s = Math.min(Math.max(at.scale, smallest), MAX_SCALE);
    if (s !== at.scale) {
      const to = settle(zoomAt(at, s, focal.get().x, focal.get().y), content, view);
      scheduleOnRN(snap);
      x.set(reduced ? to.x : withTiming(to.x, BACK));
      y.set(reduced ? to.y : withTiming(to.y, BACK));
      scale.set(reduced ? s : withTiming(s, BACK));
      return;
    }
    const home = settle(at, content, view);
    const outside = Math.abs(home.x - at.x) > 1 || Math.abs(home.y - at.y) > 1;
    if (outside) scheduleOnRN(snap);
    if (reduced) {
      x.set(home.x);
      y.set(home.y);
      return;
    }
    const carry = (value: SharedValue<number>, from: number, to: number, velocity: number, min: number, max: number) => {
      'worklet';
      if (Math.abs(to - from) > 1) value.set(withSpring(to, { ...SETTLE, velocity }));
      else if (isFlick(velocity) && max - min > 1) {
        value.set(withDecay({ velocity, clamp: [min, max], rubberBandEffect: true, ...DECIDED }));
      }
    };
    const [h, v] = [rangeX(content, view, s), rangeY(content, view, s)];
    carry(x, at.x, home.x, vx, h.min, h.max);
    carry(y, at.y, home.y, vy, v.min, v.max);
  };

  const pan = usePanGesture({
    testID: 'tree-pan',
    minDistance: DRAG,
    averageTouches: true,
    onBegin: hold,
    onActivate: () => {
      'worklet';
      take();
      panning.set(true);
    },
    onUpdate: (event) => {
      'worklet';
      pulled.set((at) => ({ ...at, x: at.x + event.changeX, y: at.y + event.changeY }));
      follow();
    },
    onDeactivate: (event) => {
      'worklet';
      panning.set(false);
      speed.set({ x: event.velocityX, y: event.velocityY });
    },
    onFinalize: () => {
      'worklet';
      panning.set(false);
      letGo();
    },
  });

  const pinch = usePinchGesture({
    testID: 'tree-pinch',
    onBegin: hold,
    onActivate: (event) => {
      'worklet';
      take();
      pinching.set(true);
      focal.set({ x: event.focalX, y: event.focalY });
    },
    onUpdate: (event) => {
      'worklet';
      focal.set({ x: event.focalX, y: event.focalY });
      pulled.set((at) => zoomAt(at, at.scale * event.scaleChange, event.focalX, event.focalY));
      follow();
    },
    onFinalize: () => {
      'worklet';
      pinching.set(false);
      // Two fingers never lift at once; the last one leaving is not a flick.
      speed.set({ x: 0, y: 0 });
      letGo();
    },
  });

  const gesture = useSimultaneousGestures(pan, pinch);

  // ---- buttons ----

  const zoomBy = (factor: number) => {
    const at = now();
    const to = Math.min(Math.max(at.scale * factor, smallest), MAX_SCALE);
    const middle = (insets.top + view.height - insets.bottom) / 2;
    const there = zoomAt(at, to, view.width / 2, middle);
    flyTo((v) => settle(there, content, v));
  };

  return {
    x,
    y,
    scale,
    view,
    drawn,
    gesture,
    onLayout,
    now,
    rest,
    flyTo,
    aim,
    bigger: () => zoomBy(STEP),
    smaller: () => zoomBy(1 / STEP),
    whole: () => flyTo((v) => wholeTree(box, v, insets)),
    toggleAt: (px, py) => {
      const at = now();
      const close = at.scale < CLOSE_UP * 0.85 ? zoomAt(at, CLOSE_UP, px, py) : null;
      flyTo((v) => (close === null ? wholeTree(box, v, insets) : settle(close, content, v)));
    },
  };
}
