import { useEffect } from 'react';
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

import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';
import { tokens } from '../src/theme/tokens';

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

function ThemedRoot() {
  const { c, mode } = useTheme();
  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: c.bg }]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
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
      <ThemedRoot />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
