// Shared set-up for the screen tests: the real expo-router navigation, with the theme and toast
// providers the root layout supplies. The database comes from ./currentDb.

import type { ComponentType } from 'react';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import TabsLayout from '../../app/(tabs)/_layout';
import Chat from '../../app/(tabs)/chat';
import Family from '../../app/(tabs)/family';
import History from '../../app/(tabs)/history';
import Home from '../../app/(tabs)/home';
import Settings from '../../app/(tabs)/settings';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { ToastProvider } from '../../src/ui/Toast';

function TestLayout() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </ToastProvider>
    </ThemeProvider>
  );
}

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
