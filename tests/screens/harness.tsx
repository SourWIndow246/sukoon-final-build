// Shared set-up for the screen tests: the real expo-router navigation, with the theme, toast and gesture
// providers the root layout supplies. The database comes from ./currentDb.

import type { ComponentType } from 'react';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import TabsLayout from '../../app/(tabs)/_layout';
import Chat from '../../app/(tabs)/chat';
import Family from '../../app/(tabs)/family';
import History from '../../app/(tabs)/history';
import Home from '../../app/(tabs)/home';
import Settings from '../../app/(tabs)/settings';
import type { Lang } from '../../src/domain/types';
import { LanguageProvider, LanguageSync } from '../../src/i18n';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { ToastProvider } from '../../src/ui/Toast';

function TestLayout() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <GestureHandlerRootView>
          <Stack screenOptions={{ headerShown: false }} />
        </GestureHandlerRootView>
      </ToastProvider>
    </ThemeProvider>
  );
}

/**
 * The same with the app's language held above it, starting in `lang`, and kept in the account as the root
 * layout does. Pass it as a route: `renderScreens({ ...routes, _layout: layoutIn('Hindi') }, url)`. Without
 * it everything is in English.
 */
export const layoutIn = (lang: Lang) =>
  function LayoutInLanguage() {
    return (
      <LanguageProvider initialLang={lang}>
        <LanguageSync />
        <TestLayout />
      </LanguageProvider>
    );
  };

type Routes = Record<string, ComponentType>;

/** Render these routes (the file names expo-router would see) starting at `initialUrl`. */
export function renderScreens(routes: Routes, initialUrl: string) {
  return renderRouter({ _layout: TestLayout, ...routes }, { initialUrl });
}

/** The five tab screens under the real tab layout, as the app has them. */
export const tabRoutes: Routes = {
  '(tabs)/_layout': TabsLayout,
  '(tabs)/home': Home,
  '(tabs)/family': Family,
  '(tabs)/chat': Chat,
  '(tabs)/history': History,
  '(tabs)/settings': Settings,
};
