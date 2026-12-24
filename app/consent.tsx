import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, BackHandler, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { beforeYouStart, changeLanguage, consentNotSaved, iUnderstand } from '../src/auth/authCopy';
import { DISCLAIMER, recordConsent } from '../src/auth/consent';
import { LanguagePage } from '../src/auth/LanguagePage';
import { useLang, useLangChosen } from '../src/i18n';
import { Problem } from '../src/member/Field';
import { disclaimer } from '../src/settings/settingsCopy';
import { useTheme } from '../src/theme/ThemeProvider';
import { leafCorner, tokens } from '../src/theme/tokens';
import { Foliage } from '../src/ui/art';
import { Button } from '../src/ui/Button';
import { LanguageIcon } from '../src/ui/icons';
import { Rise } from '../src/ui/Rise';
import { Text } from '../src/ui/Text';
import { Wordmark } from '../src/ui/Wordmark';

const LEAVES = tokens.touch * 4;

/**
 * The disclaimer, as a popup over a dimmed page. It has one answer, so there is nothing to tap outside it
 * and no way to close it without answering. The words scroll when they do not fit, and the answer stays
 * under them, because nobody can get into Sukoon without it.
 */
function Disclaimer({ onChangeLanguage }: { onChangeLanguage: () => void }) {
  const { c, mode, largeText } = useTheme();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const lang = useLang();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const agreeing = useRef(false);

  // A screen reader starts at the question, not wherever the last page left it.
  const heading = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (heading.current) AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
  }, []);

  async function agree() {
    if (agreeing.current) return;
    agreeing.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await recordConsent();
    } catch {
      agreeing.current = false;
      setBusy(false);
      setFailed(true);
      return;
    }
    router.replace('/'); // the gate now sees consent and sends the user on to log in
  }

  const scrim = mode === 'dark' ? c.bg : c.text;
  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.behind}>
        {largeText ? null : <Foliage variant="crown" width={width} height={LEAVES} />}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: scrim, opacity: tokens.opacity.scrim }]} testID="consent-scrim" />
      </View>
      {largeText ? null : (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.brand}>
          {/* Over the dimming, so it is as bright as the light it stands for. */}
          <Wordmark still centered color={mode === 'dark' ? undefined : c.onHero} />
        </View>
      )}
      <View style={styles.middle}>
        <Rise index={0} style={styles.fits}>
          <View
            accessibilityViewIsModal
            testID="consent-popup"
            style={[styles.popup, { backgroundColor: c.surface, borderColor: c.line }]}
          >
            <ScrollView style={styles.fits} contentContainerStyle={styles.words} testID="consent-words">
              <View ref={heading} accessible accessibilityRole="header" accessibilityLabel={beforeYouStart(lang)}>
                <Text variant="title">{beforeYouStart(lang)}</Text>
              </View>
              <Text>{disclaimer(lang)}</Text>
              {/* What is agreed to is the English, so it is always there to read. */}
              {lang === 'English' ? null : (
                <Text variant="caption" muted>
                  {DISCLAIMER}
                </Text>
              )}
              <Button
                label={changeLanguage(lang)}
                icon={LanguageIcon}
                variant="ghost"
                onPress={onChangeLanguage}
                style={styles.quiet}
              />
            </ScrollView>
            {failed ? <Problem>{consentNotSaved(lang)}</Problem> : null}
            <Button label={iUnderstand(lang)} size="large" loading={busy} onPress={() => void agree()} />
          </View>
        </Rise>
      </View>
    </SafeAreaView>
  );
}

/** The first thing anyone sees, once: which language, then the disclaimer in it. app/index.tsx decides who comes here. */
export default function Consent() {
  const chosen = useLangChosen();
  const [step, setStep] = useState<'language' | 'disclaimer'>(chosen ? 'disclaimer' : 'language');
  const [first] = useState(!chosen);
  // The languages were opened from the disclaimer, with "Change language".
  const [changing, setChanging] = useState(false);

  // The phone's Back goes to the page the person came from: from the disclaimer to the languages the first
  // time, and from the languages to the disclaimer when they were opened there. Otherwise it leaves the app.
  const before = step === 'disclaimer' ? (first ? 'language' : null) : changing ? 'disclaimer' : null;
  useEffect(() => {
    if (before === null) return undefined;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      setChanging(false);
      setStep(before);
      return true;
    });
    return () => listener.remove();
  }, [before]);

  function change() {
    setChanging(true);
    setStep('language');
  }

  function choose() {
    setChanging(false);
    setStep('disclaimer');
  }

  return step === 'language' ? <LanguagePage play={!chosen} onChosen={choose} /> : <Disclaimer onChangeLanguage={change} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: tokens.space[3] },
  behind: { ...StyleSheet.absoluteFill },
  brand: { paddingTop: tokens.space[3] },
  middle: { flex: 1, justifyContent: 'center', paddingVertical: tokens.space[3] },
  // As tall as its words, and never taller than the room there is.
  fits: { flexShrink: 1 },
  popup: {
    flexShrink: 1,
    gap: tokens.space[3],
    padding: tokens.space[4],
    borderWidth: tokens.border.hair,
    ...leafCorner('card'),
  },
  words: { gap: tokens.space[2] },
  quiet: { alignSelf: 'flex-start', paddingHorizontal: 0 },
});
