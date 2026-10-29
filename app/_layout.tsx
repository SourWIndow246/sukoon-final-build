import { useEffect, type ReactElement, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';
import { NunitoSans_400Regular } from '@expo-google-fonts/nunito-sans/400Regular';
import { NunitoSans_600SemiBold } from '@expo-google-fonts/nunito-sans/600SemiBold';
import { NunitoSans_700Bold } from '@expo-google-fonts/nunito-sans/700Bold';
import { NunitoSans_800ExtraBold } from '@expo-google-fonts/nunito-sans/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { RouteGuard } from '../src/auth/RouteGuard';
import { SessionProvider, useSession } from '../src/auth/SessionProvider';
import { DbProvider } from '../src/db/DbProvider';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';
import { ThemeSync } from '../src/theme/ThemeSync';
import { tokens } from '../src/theme/tokens';
import { ToastProvider } from '../src/ui/Toast';

// Keep the splash screen up until the fonts are ready so text never flashes in a fallback face.
SplashScreen.preventAutoHideAsync();

// Family names come from the tokens, so components never hard-code them.
const { family } = tokens.type;
const fonts = {
  [family.regular]: NunitoSans_400Regular,
  [family.semibold]: NunitoSans_600SemiBold,
  [family.bold]: NunitoSans_700Bold,
  [family.extrabold]: NunitoSans_800ExtraBold,
  [family.devanagari]: NotoSansDevanagari_400Regular,
  [family.devanagariBold]: NotoSansDevanagari_700Bold,
};

/** Opens the database of whoever is signed in; every screen below can then call useDb(). */
function AccountDb({ children }: { children: ReactNode }) {
  const { userId } = useSession();
  return (
    <DbProvider userId={userId}>
      {/* Brings back this account's saved Dark / Light / Phone choice once its database is open. */}
      {userId !== null && <ThemeSync />}
      {children}
    </DbProvider>
  );
}

/** Wraps every screen of the root navigator so none that needs an account shows without one. */
function guardScreen({ route, children }: { route: { name: string }; children: ReactElement }) {
  return <RouteGuard routeName={route.name}>{children}</RouteGuard>;
}

function ThemedRoot() {
  const { c, mode } = useTheme();
  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: c.bg }]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <AccountDb>
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}
          screenLayout={guardScreen}
        >
          {/* Plus opens over whatever screen asked for it. */}
          <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
          {/* Adding or editing a family member also opens over the screen that asked for it. */}
          <Stack.Screen name="member/edit" options={{ presentation: 'modal' }} />
        </Stack>
      </AccountDb>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fonts);
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // If a font fails to load, carry on with the system font rather than hanging on the splash.
  if (!ready) return null;

  return (
    <ThemeProvider>
      <ToastProvider>
        <SessionProvider>
          <ThemedRoot />
        </SessionProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
