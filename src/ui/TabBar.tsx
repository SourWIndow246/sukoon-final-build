import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import {
  Circle,
  History as HistoryIcon,
  House,
  MessageCircle,
  Settings as SettingsIcon,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { usePressScale, useSpringTo } from './motion';
import { Text } from './Text';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The tabs, by the name of their screen file: the words and the icon each one shows. */
const TABS: Record<string, { label: string; icon: LucideIcon }> = {
  home: { label: 'Home', icon: House },
  family: { label: 'Family', icon: Users },
  chat: { label: 'Care chat', icon: MessageCircle },
  history: { label: 'History', icon: HistoryIcon },
  settings: { label: 'Settings', icon: SettingsIcon },
};

const ICON_SIZE = tokens.space[4];

// The pill is a little narrower than its tab, so neighbouring pills never touch mid-slide.
const PILL_INSET = tokens.space[0];

const LABEL_MIN_SCALE = 0.8;

type TabItemProps = {
  label: string;
  icon: LucideIcon;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
};

/** One tab: a large icon with its label always beneath it. */
function TabItem({ label, icon: Icon, focused, onPress, onLongPress }: TabItemProps) {
  const { c, t } = useTheme();
  const press = usePressScale(false);
  // The pill behind the tab in front is a quiet `raised` step, so green stays for the words on it.
  const colour = focused ? c.accent : c.textMuted;

  return (
    <AnimatedPressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.item, press.style]}
    >
      <Icon color={colour} size={ICON_SIZE} />
      <Text
        variant="caption"
        // One line always: with Easy reading on, a label too wide for its slot shrinks a little.
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={LABEL_MIN_SCALE}
        // Easy reading already makes the captions bigger; the phone's own font size may add only a
        // little more, or a label like "Settings" outgrows its slot.
        maxFontSizeMultiplier={tokens.type.scale.large}
        style={[styles.label, { color: colour, fontFamily: focused ? t.family.bold : t.family.regular }]}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

/** The bottom bar of the app: labelled tabs, with a pill that slides to the one in front. */
export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { c } = useTheme();
  const springTo = useSpringTo();

  const [rowWidth, setRowWidth] = useState(0);
  const slot = rowWidth / state.routes.length;

  // Where the pill is, in dp from the start of the row. Only this moves; its size never changes.
  const x = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (slot === 0) return;
    const target = state.index * slot;
    // The first time the width is known the pill appears behind the tab in front, rather than
    // sliding in from the edge.
    x.value = placed.current ? springTo(target) : target;
    placed.current = true;
  }, [slot, state.index, x, springTo]);
  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const onRowLayout = (event: LayoutChangeEvent) => setRowWidth(event.nativeEvent.layout.width);

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: c.surface, borderTopColor: c.line, paddingBottom: insets.bottom + tokens.space[1] },
      ]}
    >
      <View accessibilityRole="tablist" onLayout={onRowLayout} style={styles.row} testID="tab-row">
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pill,
            { backgroundColor: c.raised, width: Math.max(0, slot - PILL_INSET * 2) },
            pillStyle,
          ]}
          testID="tab-pill"
        />
        {state.routes.map((route, index) => {
          const tab = TABS[route.name] ?? { label: route.name, icon: Circle };
          const focused = index === state.index;
          return (
            <TabItem
              key={route.key}
              label={tab.label}
              icon={tab.icon}
              focused={focused}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingTop: tokens.space[1],
    paddingHorizontal: tokens.space[1],
    borderTopWidth: tokens.border.hair,
  },
  row: { flexDirection: 'row' },
  pill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: PILL_INSET,
    borderRadius: tokens.radius.md,
  },
  item: {
    flex: 1,
    minHeight: tokens.touch,
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[0],
    paddingVertical: tokens.space[1],
  },
  label: { textAlign: 'center' },
});
