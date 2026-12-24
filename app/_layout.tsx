import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Laila_600SemiBold } from '@expo-google-fonts/laila/600SemiBold';
import { Laila_700Bold } from '@expo-google-fonts/laila/700Bold';
import { Mukta_400Regular } from '@expo-google-fonts/mukta/400Regular';
import { Mukta_600SemiBold } from '@expo-google-fonts/mukta/600SemiBold';
import { Mukta_700Bold } from '@expo-google-fonts/mukta/700Bold';
import { useFonts } from 'expo-font';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { RouteGuard } from '../src/auth/RouteGuard';
import { SessionProvider, useSession } from '../src/auth/SessionProvider';
import { DbProvider } from '../src/db/DbProvider';
import { takeFreshStart } from '../src/db/open';
import { LanguageProvider, LanguageSync, useLang } from '../src/i18n';
import { couldNotOpen, logOut, openAgain, startedFresh } from '../src/i18n/startupCopy';
import { PhotoSweep } from '../src/prescriptions/PhotoSweep';
import { KeepLook } from '../src/theme/KeepLook';
import { readStoredLook } from '../src/theme/lookStore';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';
import { ThemeSync } from '../src/theme/ThemeSync';
import { ThemeVeil } from '../src/theme/ThemeVeil';
import { tokens } from '../src/theme/tokens';
import { Foliage } from '../src/ui/art';
import { Button } from '../src/ui/Button';
import { LogoutIcon, RetryIcon } from '../src/ui/icons';
import { Screen } from '../src/ui/Screen';
import { Text } from '../src/ui/Text';
import { ToastProvider, useToast } from '../src/ui/Toast';
import { useReduceMotion } from '../src/ui/useReduceMotion';

// Keep the splash screen up until the fonts are ready so text never flashes in a fallback face.
SplashScreen.preventAutoHideAsync();

// Family names come from the tokens, so components never hard-code them.
const { family } = tokens.type;
const fonts = {
  [family.regular]: Mukta_400Regular,
  [family.semibold]: Mukta_600SemiBold,
  [family.bold]: Mukta_700Bold,
  [family.heading]: Laila_600SemiBold,
  [family.headingBold]: Laila_700Bold,
};

/**
 * Says once, after the account's database opens, that an old database this phone could not read
 * was set aside and Sukoon started fresh (see `openDb`).
 */
function FreshStartNotice({ userId }: { userId: string }) {
  const toast = useToast();
  const lang = useLang();
  useEffect(() => {
    if (takeFreshStart(userId)) toast.show(startedFresh(lang)); // true only the first time it is asked
  }, [lang, toast, userId]);
  return null;
}

/** Opens the database of whoever is signed in; every screen below can then call useDb(). */
function AccountDb({ children }: { children: ReactNode }) {
  const { userId } = useSession();
  return (
    <DbProvider userId={userId}>
      {/* Brings back this account's saved Dark / Light / Phone choice once its database is open. */}
      {userId !== null && <ThemeSync />}
      {/* The same for the app's language, and saves a new choice in the account. */}
      {userId !== null && <LanguageSync />}
      {userId !== null && <FreshStartNotice userId={userId} />}
      {/* Deletes prescription photos left behind in this account's folder. */}
      {userId !== null && <PhotoSweep />}
      {children}
    </DbProvider>
  );
}

/** Wraps every screen of the root navigator so none that needs an account shows without one. */
function guardScreen({ route, children }: { route: { name: string }; children: ReactElement }) {
  return <RouteGuard routeName={route.name}>{children}</RouteGuard>;
}

/**
 * The start-up pages and the tabs take over from each other in place. The rest of the app goes deeper, so a
 * page slides in from the side and Back slides it away.
 */
const IN_PLACE = ['index', 'consent', 'sign-in', '(tabs)'];
/** Forms come up over the screen that asked for them, and go back down. */
const FORMS = ['member/edit', 'prescription/new', 'prescription/edit'];

function ThemedRoot() {
  const { c, mode } = useTheme();
  const reduced = useReduceMotion();
  // All native, so they stay smooth while a page is still being made ready.
  const moves = (animation: 'fade' | 'slide_from_bottom' | 'ios_from_right') => (reduced ? 'none' : animation);
  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: c.bg }]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <AccountDb>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: c.bg },
            // The same on every Android; the phone's own is a zoom on old ones and a slide on new ones.
            animation: moves('ios_from_right'),
          }}
          screenLayout={guardScreen}
        >
          {IN_PLACE.map((name) => (
            <Stack.Screen key={name} name={name} options={{ animation: moves('fade') }} />
          ))}
          {FORMS.map((name) => (
            <Stack.Screen key={name} name={name} options={{ presentation: 'modal', animation: moves('slide_from_bottom') }} />
          ))}
        </Stack>
      </AccountDb>
      <ThemeVeil />
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fonts);
  const ready = fontsLoaded || fontError !== null;
  // Read before the first frame, so nothing is drawn dark and small for someone who chose otherwise.
  const [look] = useState(readStoredLook);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // If a font fails to load, carry on with the system font rather than hanging on the splash.
  if (!ready) return null;

  return (
    // Lets KeyboardAware and the sheets follow the keyboard frame by frame.
    <KeyboardProvider>
      <LanguageProvider>
        <ThemeProvider initialMode={look.mode} initialEasyReading={look.easyReading}>
          <KeepLook />
          <ToastProvider>
            <SessionProvider>
              <ThemedRoot />
            </SessionProvider>
          </ToastProvider>
        </ThemeProvider>
      </LanguageProvider>
    </KeyboardProvider>
  );
}

const CROWN = tokens.touch * 3.5;

/** What the error boundary shows: plain words, then try again or log out. */
function StartupProblem({ retry }: { retry: () => Promise<void> }) {
  const { signOut } = useSession();
  const lang = useLang();
  const { width } = useWindowDimensions();
  const [leaving, setLeaving] = useState(false);

  async function leave() {
    setLeaving(true);
    try {
      await signOut(); // clears this phone's session even without signal
    } catch {
      // Nothing more to do: the app opens on sign-in either way once nobody is signed in.
    }
    setLeaving(false);
    await retry();
  }

  return (
    // It scrolls: with the largest text, Log out would be below the edge.
    <Screen scroll backdrop={<Foliage variant="crown" width={width} height={CROWN} />}>
      <View style={styles.problem}>
        <Text variant="title" accessibilityRole="header">
          {couldNotOpen(lang)}
        </Text>
        <Button label={openAgain(lang)} icon={RetryIcon} size="large" disabled={leaving} onPress={() => void retry()} />
        <Button label={logOut(lang)} icon={LogoutIcon} variant="secondary" loading={leaving} onPress={() => void leave()} />
      </View>
    </Screen>
  );
}

/**
 * Shown in place of the whole app when something below the root layout throws while drawing, such
 * as the account's database failing to open (DbProvider throws for exactly this). It replaces the
 * layout and so its providers, which is why it brings its own language, theme and session.
 */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  useEffect(() => {
    void SplashScreen.hideAsync(); // in case the problem came before the splash went away
  }, []);
  const [look] = useState(readStoredLook);

  return (
    <LanguageProvider>
      <ThemeProvider initialMode={look.mode} initialEasyReading={look.easyReading}>
        <SessionProvider>
          <StartupProblem retry={retry} />
        </SessionProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Below the leaves.
  problem: { gap: tokens.space[3], paddingTop: tokens.touch * 2 },
});
