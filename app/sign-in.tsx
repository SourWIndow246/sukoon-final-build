import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isCode, isEmail, normaliseEmail } from '../src/auth/emailRules';
import { useSession } from '../src/auth/SessionProvider';
import { useTheme } from '../src/theme/ThemeProvider';
import { tokens } from '../src/theme/tokens';

const CODE_LENGTH = 6;

// Spacing steps from the tokens: 4, 8, 16, 24 and 32.
const HAIR = tokens.space[0];
const GAP = tokens.space[1];
const PAD = tokens.space[3];
const SECTION = tokens.space[4];
const BIG = tokens.space[5];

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

// Two steps on one screen: the email, then the 6-digit code that was emailed. Errors from
// the session arrive as plain sentences and are shown right under the field they belong to.
export default function SignIn() {
  const { c, t } = useTheme();
  const { userId, sendCode, verify } = useSession();

  const [step, setStep] = useState<'email' | 'code'>('email');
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

  const signIn = () => attempt(() => verify(email, code));

  function editEmail(text: string) {
    setEmail(text);
    setError(null);
  }

  function editCode(text: string) {
    setCode(text.replace(/\D/g, '').slice(0, CODE_LENGTH));
    setError(null);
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
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[t.h1, { color: c.accent }]}>sukoon.</Text>
        <Text accessibilityRole="header" style={[t.h2, styles.heading, { color: c.text }]}>
          Sign in
        </Text>

        {step === 'email' ? (
          <>
            <Text style={[t.body, { color: c.text }]}>
              Enter your email and we will send you a 6-digit code. No password needed.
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
              We sent a 6-digit code to {normaliseEmail(email)}. It can take a minute to arrive.
            </Text>
            <View style={styles.codeRow}>
              {Array.from({ length: CODE_LENGTH }, (_, i) => {
                const active = i === Math.min(code.length, CODE_LENGTH - 1);
                return (
                  <View
                    key={i}
                    style={[
                      styles.codeBox,
                      { backgroundColor: c.surface, borderColor: error ? c.red : active ? c.accent : c.textMuted },
                    ]}
                  >
                    <Text style={[t.h1, { color: c.text }]}>{code[i] ?? ''}</Text>
                  </View>
                );
              })}
              {/* One invisible field over the boxes: typing, pasting and the keyboard all work normally. */}
              <TextInput
                accessibilityLabel="6-digit code"
                autoFocus
                caretHidden
                editable={!busy}
                keyboardType="number-pad"
                onChangeText={editCode}
                style={[StyleSheet.absoluteFill, styles.hiddenInput]}
                value={code}
              />
            </View>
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

        {step === 'email' ? (
          <ActionButton label="Send code" onPress={requestFirstCode} disabled={busy || !isEmail(email)} />
        ) : (
          <>
            <ActionButton label="Sign in" onPress={signIn} disabled={busy || !isCode(code)} />
            <ActionButton label="Send a new code" onPress={requestNewCode} disabled={busy} quiet />
            <ActionButton label="Use a different email" onPress={backToEmail} disabled={busy} quiet />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: SECTION, paddingVertical: BIG },
  heading: { marginTop: BIG, marginBottom: GAP },
  field: {
    minHeight: tokens.touch,
    marginTop: SECTION,
    paddingHorizontal: PAD,
    borderWidth: tokens.border.strong,
    borderRadius: tokens.radius.md,
  },
  codeRow: { flexDirection: 'row', gap: GAP, marginTop: SECTION },
  codeBox: {
    flex: 1,
    minHeight: tokens.touch + SECTION,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: tokens.border.strong,
    borderRadius: tokens.radius.sm,
  },
  hiddenInput: { opacity: tokens.opacity.hidden },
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
});
