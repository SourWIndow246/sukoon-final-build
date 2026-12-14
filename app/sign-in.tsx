import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CODE_MAX_LENGTH, isCode, isEmail, normaliseEmail } from '../src/auth/emailRules';
import { GoogleMark } from '../src/auth/GoogleMark';
import { useSession } from '../src/auth/SessionProvider';
import { useTheme } from '../src/theme/ThemeProvider';
import { tokens } from '../src/theme/tokens';
import { KeyboardAware, useKeyboardOpen } from '../src/ui/KeyboardAware';

// Spacing steps from the tokens: 4, 8, 16, 24 and 32.
const HAIR = tokens.space[0];
const GAP = tokens.space[1];
const PAD = tokens.space[3];
const SECTION = tokens.space[4];
const BIG = tokens.space[5];
const GOOGLE_MARK = 20; // dp, the size of Google's "G" beside the label

type ButtonProps = { label: string; onPress: () => void; disabled?: boolean; quiet?: boolean };

/** A full-width button; `quiet` makes it a plain text link for the less important choices. */
function ActionButton({ label, onPress, disabled = false, quiet = false }: ButtonProps) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        quiet
          ? styles.quietButton
          : { backgroundColor: c.primary, opacity: disabled ? tokens.opacity.disabled : 1 },
      ]}
    >
      <Text style={[t.bodyStrong, { color: quiet ? c.accent : c.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

/** "Continue with Google": the G mark, then the label; the label wraps at large text sizes. */
function GoogleButton({ onPress, disabled }: { onPress: () => void; disabled: boolean }) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityLabel="Continue with Google"
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        styles.googleButton,
        {
          backgroundColor: c.surface,
          borderColor: c.textMuted,
          opacity: disabled ? tokens.opacity.disabled : 1,
        },
      ]}
    >
      <GoogleMark size={GOOGLE_MARK} />
      <Text style={[t.bodyStrong, styles.googleLabel, { color: c.text }]}>Continue with Google</Text>
    </Pressable>
  );
}

// Up to three steps on one screen: a choice between Google and email (only when this build offers
// Google), the email, then the code that was emailed. The Supabase project decides
// how many digits that code has (6 to 10), so the field takes any of them. Errors from
// the session arrive as plain sentences and are shown right under the field they belong to.
export default function SignIn() {
  const { c, t } = useTheme();
  const { userId, sendCode, verify, googleSignInAvailable, signInWithGoogle } = useSession();
  const keyboardOpen = useKeyboardOpen();

  const [step, setStep] = useState<'choose' | 'email' | 'code'>(googleSignInAvailable ? 'choose' : 'email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  /** Run one request: block double presses, clear old messages, show a new error if it fails. */
  async function attempt(request: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await request();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const requestFirstCode = () =>
    attempt(async () => {
      await sendCode(email);
      setCode('');
      setStep('code');
    });

  const requestNewCode = () =>
    attempt(async () => {
      await sendCode(email);
      setNotice('We sent you a new code.');
    });

  const continueWithGoogle = () => attempt(signInWithGoogle);

  const signIn = () => attempt(() => verify(email, code));

  function editEmail(text: string) {
    setEmail(text);
    setError(null);
  }

  function editCode(text: string) {
    setCode(text.replace(/\D/g, '').slice(0, CODE_MAX_LENGTH));
    setError(null);
  }

  function backToChoice() {
    setStep('choose');
    setError(null);
    setNotice(null);
  }

  function backToEmail() {
    setStep('email');
    setError(null);
    setNotice(null);
  }

  const message = error ?? notice;

  // Signing in changes the session, which also opens the account's database and rebuilds the
  // screens; a redirect rendered here is safe through that, where a call to the router is not.
  if (userId !== null) return <Redirect href="/" />;

  return (
    // The screen shrinks above the keyboard, so the field and its button stay in view; with the
    // keyboard up the content sits at the top instead of the middle.
    <KeyboardAware style={{ backgroundColor: c.bg }} testID="sign-in-keyboard">
      <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
        <ScrollView
          contentContainerStyle={[styles.content, keyboardOpen ? styles.contentTop : null]}
          keyboardShouldPersistTaps="handled"
          testID="sign-in-scroll"
        >
          <Text style={[t.h1, { color: c.accent }]}>sukoon.</Text>
          <Text accessibilityRole="header" style={[t.h2, styles.heading, { color: c.text }]}>
            Sign in
          </Text>

          {step === 'choose' ? (
            <Text style={[t.body, { color: c.text }]}>
              Use your Google account, or get a code by email. No password needed.
            </Text>
          ) : step === 'email' ? (
            <>
              <Text style={[t.body, { color: c.text }]}>
                Enter your email and we will send you a code. No password needed.
              </Text>
              <TextInput
                accessibilityLabel="Email address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                autoFocus
                editable={!busy}
                keyboardType="email-address"
                onChangeText={editEmail}
                onSubmitEditing={isEmail(email) ? requestFirstCode : undefined}
                placeholder="you@example.com"
                placeholderTextColor={c.textMuted}
                returnKeyType="send"
                selectionColor={c.accent}
                style={[
                  t.body,
                  styles.field,
                  { color: c.text, backgroundColor: c.surface, borderColor: error ? c.red : c.textMuted },
                ]}
                value={email}
              />
            </>
          ) : (
            <>
              <Text style={[t.body, { color: c.text }]}>
                We sent a code to {normaliseEmail(email)}. It can take a minute to arrive.
              </Text>
              {/* One large, visible number field that takes the focus itself; the whole field is the
                  tap target, it holds a code of any length, and pasting works. No invisible input. */}
              <TextInput
                accessibilityLabel="Code from your email"
                autoComplete="one-time-code"
                autoFocus
                editable={!busy}
                keyboardType="number-pad"
                maxLength={CODE_MAX_LENGTH}
                onChangeText={editCode}
                onSubmitEditing={isCode(code) ? signIn : undefined}
                placeholder="Code from your email"
                placeholderTextColor={c.textMuted}
                returnKeyType="done"
                selectionColor={c.accent}
                style={[
                  t.h2,
                  styles.field,
                  styles.codeField,
                  // Spaced digits read more easily; the placeholder stays unspaced so it fits.
                  code === '' ? null : styles.codeDigits,
                  { color: c.text, backgroundColor: c.surface, borderColor: error ? c.red : c.accent },
                ]}
                textContentType="oneTimeCode"
                value={code}
              />
            </>
          )}

          {message !== null && (
            <Text
              accessibilityLiveRegion="polite"
              accessibilityRole={error ? 'alert' : undefined}
              style={[t.body, styles.message, { color: error ? c.red : c.text }]}
            >
              {message}
            </Text>
          )}

          {step === 'choose' ? (
            <>
              <GoogleButton onPress={continueWithGoogle} disabled={busy} />
              <ActionButton label="Use email instead" onPress={backToEmail} disabled={busy} quiet />
            </>
          ) : step === 'email' ? (
            <>
              <ActionButton label="Send code" onPress={requestFirstCode} disabled={busy || !isEmail(email)} />
              {googleSignInAvailable && (
                <ActionButton label="Use Google instead" onPress={backToChoice} disabled={busy} quiet />
              )}
            </>
          ) : (
            <>
              <ActionButton label="Sign in" onPress={signIn} disabled={busy || !isCode(code)} />
              <ActionButton label="Send a new code" onPress={requestNewCode} disabled={busy} quiet />
              <ActionButton label="Use a different email" onPress={backToEmail} disabled={busy} quiet />
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </KeyboardAware>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: SECTION, paddingVertical: BIG },
  contentTop: { justifyContent: 'flex-start' },
  heading: { marginTop: BIG, marginBottom: GAP },
  field: {
    minHeight: tokens.touch,
    marginTop: SECTION,
    paddingHorizontal: PAD,
    borderWidth: tokens.border.strong,
    borderRadius: tokens.radius.md,
  },
  codeField: { minHeight: tokens.touch + SECTION, textAlign: 'center' },
  codeDigits: { letterSpacing: GAP },
  message: { marginTop: PAD },
  button: {
    minHeight: tokens.touch,
    marginTop: PAD,
    paddingVertical: PAD,
    paddingHorizontal: SECTION,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.md,
  },
  quietButton: { marginTop: HAIR },
  googleButton: {
    flexDirection: 'row',
    gap: PAD,
    borderWidth: tokens.border.strong,
  },
  googleLabel: { flexShrink: 1, textAlign: 'center' },
});
