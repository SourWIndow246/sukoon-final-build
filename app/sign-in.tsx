import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  authProblemWords,
  changeLanguage,
  chooseHow,
  codeField,
  codeSentTo,
  continueWithGoogle,
  emailField,
  enterEmail,
  haveCode,
  logIn,
  newCode,
  newCodeIn,
  newCodeSent,
  otherEmail,
  sendCode as sendCodeLabel,
  useEmail as emailInstead,
  useGoogle as googleInstead,
  whereRecordsAre,
} from '../src/auth/authCopy';
import { readCodeSent, storeCodeSent, type CodeSent } from '../src/auth/codeSent';
import { CODE_MAX_LENGTH, normaliseEmail } from '../src/auth/emailRules';
import { GoogleMark } from '../src/auth/GoogleMark';
import { LanguagePage } from '../src/auth/LanguagePage';
import { LanternHead } from '../src/auth/LanternHead';
import { useSession } from '../src/auth/SessionProvider';
import { useLang } from '../src/i18n';
import { Problem, TextField } from '../src/member/Field';
import { useTheme } from '../src/theme/ThemeProvider';
import { leafCorner, tokens } from '../src/theme/tokens';
import { Foliage } from '../src/ui/art';
import { Button } from '../src/ui/Button';
import { LanguageIcon, LockIcon } from '../src/ui/icons';
import { KeyboardAware, useKeyboardOpen } from '../src/ui/KeyboardAware';
import { useShake } from '../src/ui/motion';
import { PressableScale } from '../src/ui/PressableScale';
import { Rise } from '../src/ui/Rise';
import { Text } from '../src/ui/Text';

const LEAVES = tokens.touch * 4;
/** How long before another code may be asked for. The server refuses one straight away. */
const NEW_CODE_AFTER_MS = 30_000;

type GoogleButtonProps = { label: string; onPress: () => void; disabled: boolean; loading: boolean };

/** "Continue with Google": the G mark, then the label; the label wraps at large text sizes. */
function GoogleButton({ label, onPress, disabled, loading }: GoogleButtonProps) {
  const { c, icon } = useTheme();
  return (
    <PressableScale
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.google, { backgroundColor: c.surface, borderColor: c.outline }]}
    >
      {loading ? <ActivityIndicator color={c.text} size="small" /> : <GoogleMark size={icon.medium} />}
      <Text variant="label" style={styles.googleLabel}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** Whole seconds until another code may be asked for; 0 when it may. */
function useSecondsLeft(sent: CodeSent | null): number {
  const [now, setNow] = useState(Date.now);
  const until = sent === null ? 0 : sent.at + NEW_CODE_AFTER_MS;
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  const waiting = left > 0;
  useEffect(() => {
    setNow(Date.now());
    if (!waiting) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [until, waiting]);
  return Math.min(left, NEW_CODE_AFTER_MS / 1000);
}

type Step = 'choose' | 'email' | 'code';
type Work = 'google' | 'send' | 'verify';

// Up to three steps on one screen: a choice between Google and email (only when this build offers
// Google), the email, then the code that was emailed. The Supabase project decides
// how many digits that code has (6 to 10), so the field takes any of them. What went wrong is
// shown right under the field it belongs to. The phone's Back goes one step back.
export default function SignIn() {
  const { c, t, largeText } = useTheme();
  const { width } = useWindowDimensions();
  const lang = useLang();
  const { userId, sendCode, verify, googleSignInAvailable, signInWithGoogle } = useSession();
  const keyboardOpen = useKeyboardOpen();

  // A code sent a moment ago, before Android closed the app: carry on at the code.
  const [sent, setSent] = useState(() => readCodeSent());
  const [step, setStep] = useState<Step>(sent !== null ? 'code' : googleSignInAvailable ? 'choose' : 'email');
  const [email, setEmail] = useState(sent?.email ?? '');
  const [code, setCode] = useState('');
  const [work, setWork] = useState<Work | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [codeAgain, setCodeAgain] = useState(false);
  const [pickingLanguage, setPickingLanguage] = useState(false);
  const secondsLeft = useSecondsLeft(sent);

  const busy = work !== null;
  const running = useRef(false);

  function clearWords() {
    setError(null);
    setCodeAgain(false);
  }

  /** Run one request: block double presses, clear old messages, show a new error if it fails. */
  async function attempt(kind: Work, request: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setWork(kind);
    clearWords();
    try {
      await request();
    } catch (failure) {
      setError(failure ?? new Error());
    } finally {
      running.current = false;
      setWork(null);
    }
  }

  async function send(to: string) {
    await sendCode(to);
    const now = { email: to, at: Date.now() };
    setSent(now);
    void storeCodeSent(now);
  }

  const requestFirstCode = () =>
    attempt('send', async () => {
      await send(email);
      setCode('');
      setStep('code');
    });

  const requestNewCode = () =>
    attempt('send', async () => {
      await send(sent?.email ?? email);
      setCodeAgain(true);
    });

  const withGoogle = () => attempt('google', signInWithGoogle);
  const signIn = () => attempt('verify', () => verify(sent?.email ?? email, code));

  function goTo(next: Step) {
    setStep(next);
    clearWords();
  }

  function editEmail(text: string) {
    setEmail(text);
    setError(null);
  }

  function editCode(text: string) {
    setCode(text.replace(/\D/g, '').slice(0, CODE_MAX_LENGTH));
    setError(null);
  }

  // The latest way back, so the phone's Back is listened to once and not again with every letter typed.
  const back = useRef<() => boolean>(() => false);
  back.current = () => {
    if (pickingLanguage) setPickingLanguage(false);
    else if (step === 'code') goTo('email');
    else if (step === 'email' && googleSignInAvailable) goTo('choose');
    else return false; // the first step: Back leaves the app
    return true;
  };
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => back.current());
    return () => listener.remove();
  }, []);

  // Nothing about the code is needed once someone is in, however they got in.
  useEffect(() => {
    if (userId !== null) void storeCodeSent(null);
  }, [userId]);

  // When an email or code is not accepted, the field it was typed in shakes once as the words
  // saying why appear. The Google step has no field, so nothing shakes there.
  const fieldShake = useShake();
  const { shake } = fieldShake;
  useEffect(() => {
    if (error !== null && step !== 'choose') shake();
  }, [error, step, shake]);

  // Signing in changes the session, which also opens the account's database and rebuilds the
  // screens; a redirect rendered here is safe through that, where a call to the router is not.
  if (userId !== null) return <Redirect href="/" />;
  if (pickingLanguage) return <LanguagePage onChosen={() => setPickingLanguage(false)} />;

  const problem = error === null ? null : <Problem>{authProblemWords(error, lang)}</Problem>;
  const wait = secondsLeft > 0;

  return (
    // The screen shrinks above the keyboard, so the field and its button stay in view; with the
    // keyboard up the content sits at the top instead of the middle.
    <KeyboardAware style={{ backgroundColor: c.bg }} testID="sign-in-keyboard">
      {keyboardOpen || largeText ? null : (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.leaves}>
          <Foliage variant="crown" width={width} height={LEAVES} />
        </View>
      )}
      <SafeAreaView style={styles.root}>
        <ScrollView
          contentContainerStyle={[styles.content, keyboardOpen ? styles.contentTop : null]}
          keyboardShouldPersistTaps="handled"
          testID="sign-in-scroll"
        >
          <LanternHead small={keyboardOpen} />
          <Text variant="display" accessibilityRole="header" style={styles.centred}>
            {logIn(lang)}
          </Text>

          {/* Each step rises in as it opens, so a new step reads as a move forward, not a jump. */}
          <Rise key={step} index={0} style={styles.block}>
            {step === 'choose' ? (
              <>
                <Text style={styles.centred}>{chooseHow(lang)}</Text>
                {problem}
              </>
            ) : step === 'email' ? (
              <>
                <Text>{enterEmail(lang)}</Text>
                <Animated.View style={fieldShake.style}>
                  <TextField
                    accessibilityLabel={emailField(lang)}
                    autoCapitalize="none"
                    autoComplete="email"
                    autoCorrect={false}
                    autoFocus
                    editable={!busy}
                    invalid={error !== null}
                    keyboardType="email-address"
                    onChangeText={editEmail}
                    onSubmitEditing={requestFirstCode}
                    placeholder="you@example.com"
                    returnKeyType="send"
                    value={email}
                  />
                </Animated.View>
                {problem}
              </>
            ) : (
              <>
                <Text>{codeSentTo(normaliseEmail(sent?.email ?? email), lang)}</Text>
                {/* One large, visible number field that takes the focus itself; the whole field is the
                    tap target, it holds a code of any length, and pasting works. No invisible input. */}
                <Animated.View style={fieldShake.style}>
                  <TextInput
                    accessibilityLabel={codeField(lang)}
                    autoComplete="one-time-code"
                    autoFocus
                    editable={!busy}
                    keyboardType="number-pad"
                    maxLength={CODE_MAX_LENGTH}
                    onChangeText={editCode}
                    onSubmitEditing={signIn}
                    placeholder={codeField(lang)}
                    placeholderTextColor={c.textMuted}
                    returnKeyType="done"
                    selectionColor={c.accent}
                    style={[
                      // Spaced digits read more easily; the placeholder stays unspaced so it fits.
                      code === '' ? t.body : [styles.codeDigits, { fontFamily: t.family.bold, fontSize: t.h2.fontSize }],
                      styles.codeField,
                      { color: c.text, backgroundColor: c.surface, borderColor: error === null ? c.accent : c.text },
                    ]}
                    textContentType="oneTimeCode"
                    value={code}
                  />
                </Animated.View>
                {problem}
                {codeAgain ? (
                  <Text variant="label" accessibilityLiveRegion="polite">
                    {newCodeSent(lang)}
                  </Text>
                ) : null}
              </>
            )}
          </Rise>

          <Rise key={`buttons-${step}`} index={1} style={styles.buttons}>
            {step === 'choose' ? (
              <>
                <GoogleButton label={continueWithGoogle(lang)} onPress={withGoogle} disabled={busy} loading={work === 'google'} />
                <Button label={emailInstead(lang)} variant="ghost" onPress={() => goTo('email')} disabled={busy} />
              </>
            ) : step === 'email' ? (
              <>
                <Button label={sendCodeLabel(lang)} size="large" loading={work === 'send'} onPress={requestFirstCode} />
                {sent === null ? null : (
                  <Button label={haveCode(lang)} variant="ghost" onPress={() => goTo('code')} disabled={busy} />
                )}
                {googleSignInAvailable ? (
                  <Button label={googleInstead(lang)} variant="ghost" onPress={() => goTo('choose')} disabled={busy} />
                ) : null}
              </>
            ) : (
              <>
                <Button label={logIn(lang)} size="large" loading={work === 'verify'} disabled={work === 'send'} onPress={signIn} />
                <Button
                  label={wait ? newCodeIn(secondsLeft, lang) : newCode(lang)}
                  variant="ghost"
                  loading={work === 'send'}
                  disabled={busy || wait}
                  onPress={requestNewCode}
                />
                <Button label={otherEmail(lang)} variant="ghost" onPress={() => goTo('email')} disabled={busy} />
              </>
            )}
          </Rise>

          {step === 'code' || keyboardOpen ? null : (
            <View style={styles.foot}>
              <View style={styles.records}>
                <LockIcon color={c.accent} />
                <Text variant="caption" style={styles.recordsWords}>
                  {whereRecordsAre(lang)}
                </Text>
              </View>
              <Button
                label={changeLanguage(lang)}
                icon={LanguageIcon}
                variant="ghost"
                onPress={() => setPickingLanguage(true)}
                disabled={busy}
              />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </KeyboardAware>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  leaves: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[4],
    paddingVertical: tokens.space[4],
  },
  contentTop: { justifyContent: 'flex-start' },
  centred: { textAlign: 'center' },
  block: { gap: tokens.space[2] },
  buttons: { gap: tokens.space[1] },
  codeField: {
    minHeight: tokens.touch + tokens.space[4],
    paddingHorizontal: tokens.space[3],
    textAlign: 'center',
    borderWidth: tokens.border.strong,
    ...leafCorner('input'),
  },
  codeDigits: { letterSpacing: tokens.space[1] },
  google: {
    minHeight: tokens.touch + tokens.space[2],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[2],
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[4],
    borderWidth: tokens.border.strong,
    ...leafCorner('button'),
  },
  googleLabel: { flexShrink: 1, textAlign: 'center' },
  foot: { gap: tokens.space[1], paddingTop: tokens.space[2] },
  records: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  recordsWords: { flex: 1 },
});
