import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import type { Lang } from '../domain/types';
import { say, useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LEAF, leaf } from './art/shapes';
import { tick } from './haptics';
import {
  ChatIcon,
  FamilyIcon,
  HistoryIcon,
  HomeIcon,
  InfoIcon,
  SettingsIcon,
  type SukoonIcon,
} from './icons';
import { DECIDED, EASE_IN_OUT, EASE_OUT } from './motion';
import { PressableScale } from './PressableScale';
import { Text } from './Text';
import { useReduceMotion } from './useReduceMotion';

/** The tabs, by the name of their screen file. */
const ICONS: Record<string, SukoonIcon> = {
  home: HomeIcon,
  family: FamilyIcon,
  chat: ChatIcon,
  history: HistoryIcon,
  settings: SettingsIcon,
};

/** What each tab is called. */
export const tabLabels = (lang: Lang): Record<string, string> => ({
  home: say(lang, 'Home', 'होम', 'Home'),
  family: say(lang, 'Family', 'परिवार', 'Parivaar'),
  chat: say(lang, 'Care chat', 'केयर चैट', 'Care chat'),
  history: say(lang, 'History', 'इतिहास', 'History'),
  settings: say(lang, 'Settings', 'सेटिंग्स', 'Settings'),
});

const EDGE = tokens.space[1];

// The branch the tabs hang from, drawn 360 wide and stretched to the bar (docs/design/banyan). It
// lies a little above the bar's own ground, over the foot of the screen.
const BRANCH_TOP = 4;
const BRANCH_HEIGHT = 24;
const BRANCH_BOX = `0 ${-BRANCH_TOP} 360 ${BRANCH_HEIGHT + BRANCH_TOP}`;
const BRANCH_LINE = 'M0 14C60 2 120 16 180 9S300 2 360 13';
const GROUND = `${BRANCH_LINE}V${BRANCH_HEIGHT}H0Z`;
const BRANCH_WIDTH = 3.5;
const SPRIGS = leaf(24, 9, 11, 28) + leaf(150, 11, 10, -30) + leaf(262, 6, 11, 32) + leaf(338, 9, 10, -26);
/** How far the bar reaches up over the screen, so the page runs on behind the branch. */
const OVERLAP = tokens.space[3];

// The leaf behind the open tab's icon, and how it leans into a move.
const LEAF_BOX = '0 0 100 100';
const LEAF_PER_ICON = 52 / 28;
const LEAN = 14;
const SQUASH = 0.1;
const SLIDE = { duration: tokens.motion.tab, easing: EASE_IN_OUT, ...DECIDED };
const HALF_SLIDE = { duration: tokens.motion.tab / 2, easing: EASE_OUT, ...DECIDED };

type TabItemProps = {
  label: string;
  icon: SukoonIcon;
  index: number;
  /** Where the leaf is, counted in tabs. */
  at: SharedValue<number>;
  focused: boolean;
  /** How wide the tab is. */
  slot: number;
  onPress: () => void;
  onPressIn: () => void;
  onPressOut: () => void;
};

/**
 * One tab: a large icon with its label always beneath it. Each is drawn twice, quiet and lit, and
 * the leaf passing by brings the lit one up over the quiet one. One of the two is always fully
 * there, so neither the icon nor the word ever fades out in between.
 */
function TabItem({ label, icon: Icon, index, at, focused, slot, ...presses }: TabItemProps) {
  const { c, icon } = useTheme();

  const lit = useAnimatedStyle(() => ({
    opacity: Math.min(1, 2 * Math.max(0, 1 - Math.abs(at.value - index))),
  }));
  const quiet = useAnimatedStyle(() => ({
    opacity: Math.min(1, 2 * Math.min(1, Math.abs(at.value - index))),
  }));

  return (
    <PressableScale
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      {...presses}
      style={styles.item}
    >
      <View style={[styles.picture, { height: icon.tab * LEAF_PER_ICON }]}>
        <Animated.View style={quiet}>
          <Icon color={c.textMuted} size={icon.tab} />
        </Animated.View>
        <Animated.View style={[styles.over, styles.overPicture, lit]} testID={`tab-icon-${index}`}>
          <Icon color={c.onPrimary} filled size={icon.tab} />
        </Animated.View>
      </View>
      <View style={styles.words}>
        <Animated.View style={quiet}>
          <TabWord color={c.textMuted} slot={slot}>{label}</TabWord>
        </Animated.View>
        {/* The same word again, so a screen reader is only given the first. */}
        <Animated.View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.over, lit]}
          testID={`tab-lit-${index}`}
        >
          <TabWord color={c.text} slot={slot} bold>
            {label}
          </TabWord>
        </Animated.View>
      </View>
    </PressableScale>
  );
}

// The widest single word among the labels, "Settings" in bold, for a font size of 1, and a little
// air so it never touches the next tab. A word wider than its slot is broken in the middle.
const WIDEST_WORD = 3.67;
const AIR = 1;

type TabWordProps = { children: string; color: string; slot: number; bold?: boolean };

function TabWord({ children, color, slot, bold = false }: TabWordProps) {
  const { t } = useTheme();
  // Easy reading asks for more than a narrow phone has; then the word is as big as its slot allows,
  // but never smaller than it is without Easy reading.
  const fits = (slot - AIR) / WIDEST_WORD;
  const fontSize = Math.max(tokens.type.tab.fontSize, Math.min(t.tab.fontSize, fits));
  return (
    <Text
      variant="tab"
      numberOfLines={2}
      // The phone's own font size may add a little more, where there is room for it.
      maxFontSizeMultiplier={Math.max(1, Math.min(tokens.type.scale.large, fits / fontSize))}
      style={[styles.label, { color, fontSize }, bold && { fontFamily: t.family.bold }]}
    >
      {children}
    </Text>
  );
}

type TabBarProps = BottomTabBarProps & {
  /** Other words for the tabs, by the name of their screen file. */
  labels?: Record<string, string>;
};

/**
 * The bottom bar of the app: tabs hanging from a branch, with a leaf that slides along it to the one
 * in front. The leaf sets off the moment a tab is touched, without waiting for the screen, and goes
 * back if the finger slips away.
 */
export function TabBar({ state, emitter, navigateToTab, insets, labels }: TabBarProps) {
  const { c, icon } = useTheme();
  const reduced = useReduceMotion();
  const words = { ...tabLabels(useLang()), ...labels };

  // As wide as the window until it is measured, which is right on every phone held upright.
  const window = useWindowDimensions();
  const [rowWidth, setRowWidth] = useState(window.width - EDGE * 2);
  const slot = rowWidth / state.routes.length;

  const at = useSharedValue(state.index);
  const lean = useSharedValue(0);

  // Where the leaf is going, so that arriving at a tab already touched does not start it again.
  const going = useRef(state.index);
  const slideTo = useCallback(
    (index: number) => {
      if (going.current === index) return;
      const direction = Math.sign(index - going.current);
      going.current = index;
      if (reduced) {
        at.set(index);
        return;
      }
      at.set(withTiming(index, SLIDE));
      lean.set(withSequence(withTiming(direction, HALF_SLIDE), withTiming(0, HALF_SLIDE)));
    },
    [at, lean, reduced],
  );

  // The navigator has the last word: Back, a link or another screen can change the tab as well.
  const front = useRef(state.index);
  useEffect(() => {
    front.current = state.index;
    slideTo(state.index);
  }, [state.index, slideTo]);

  const chosen = useRef(false);
  const letGo = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(letGo.current), []);

  const slideStyle = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * slot }] }));
  const leanStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${lean.value * LEAN}deg` },
      { scaleY: 1 - SQUASH * Math.abs(lean.value) },
    ],
  }));

  const onRowLayout = (event: LayoutChangeEvent) => {
    if (event.nativeEvent.layout.width > 0) setRowWidth(event.nativeEvent.layout.width);
  };
  const leafSize = icon.tab * LEAF_PER_ICON;

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + tokens.space[1] }]}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        <View style={[styles.ground, { backgroundColor: c.surface }]} />
        <Svg height={BRANCH_HEIGHT + BRANCH_TOP} preserveAspectRatio="none" style={styles.branch} viewBox={BRANCH_BOX} width="100%">
          <Path d={GROUND} fill={c.surface} />
          <Path d={BRANCH_LINE} fill="none" stroke={c.bark} strokeWidth={BRANCH_WIDTH} />
          <Path d={SPRIGS} fill={c.foliage3} />
        </Svg>
      </View>

      <View accessibilityRole="tablist" onLayout={onRowLayout} style={styles.row} testID="tab-row">
        <Animated.View pointerEvents="none" style={[styles.slot, { width: slot }, slideStyle]} testID="tab-leaf">
          <Animated.View style={[styles.leaf, leanStyle]} testID="tab-leaf-lean">
            <Svg height={leafSize} viewBox={LEAF_BOX} width={leafSize}>
              <Path d={LEAF} fill={c.primary} />
            </Svg>
          </Animated.View>
        </Animated.View>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          return (
            <TabItem
              key={route.key}
              label={words[route.name] ?? route.name}
              icon={ICONS[route.name] ?? InfoIcon}
              index={index}
              at={at}
              focused={focused}
              slot={slot}
              onPressIn={() => {
                chosen.current = false;
                clearTimeout(letGo.current);
                slideTo(index);
              }}
              onPressOut={() => {
                // This comes just before the press itself, or with none at all if the finger slipped.
                letGo.current = setTimeout(() => {
                  if (!chosen.current) slideTo(front.current);
                }, 0);
              }}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (event.defaultPrevented) {
                  slideTo(front.current);
                  return;
                }
                chosen.current = true;
                if (focused) return;
                tick();
                slideTo(index);
                navigateToTab(route.key);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { marginTop: -OVERLAP, paddingHorizontal: EDGE },
  ground: { position: 'absolute', top: BRANCH_HEIGHT - 1, bottom: 0, left: 0, right: 0 },
  branch: { position: 'absolute', top: -BRANCH_TOP, left: 0 },
  row: { flexDirection: 'row' },
  slot: { position: 'absolute', top: 0, left: 0, alignItems: 'center' },
  leaf: { transformOrigin: 'bottom' },
  item: { flex: 1, minHeight: tokens.touch, alignItems: 'center' },
  // The leaf is widest low down, so the icon sits a little below its middle.
  picture: { alignItems: 'center', justifyContent: 'center', paddingTop: tokens.space[0] },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center' },
  overPicture: { top: tokens.space[0], justifyContent: 'center' },
  words: { alignSelf: 'stretch' },
  label: { textAlign: 'center' },
});
