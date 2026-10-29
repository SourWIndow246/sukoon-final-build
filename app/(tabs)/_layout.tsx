import type { ReactNode } from 'react';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';

import { useTheme } from '../../src/theme/ThemeProvider';
import { TabBar } from '../../src/ui/TabBar';

const renderTabBar = (props: BottomTabBarProps): ReactNode => <TabBar {...props} />;

// The five tabs, in the order they sit in the bar. The bar itself (labels, icons, sliding pill)
// is src/ui/TabBar. This whole navigator is one screen of the root Stack, so the route guard that
// wraps that screen (app/_layout.tsx) also covers every tab.
export default function TabsLayout() {
  const { c } = useTheme();

  return (
    <Tabs
      // Back goes to the tab you came from, and leaves the app from the first one you opened.
      // The default would send you to Home first, even though the app opens on Family.
      backBehavior="history"
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}
      tabBar={renderTabBar}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="family" />
      <Tabs.Screen name="chat" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
