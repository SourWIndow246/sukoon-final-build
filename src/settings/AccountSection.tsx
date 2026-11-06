import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { FileText, Trash2 } from 'lucide-react-native';

import { useSession } from '../auth/SessionProvider';
import { PRIVACY_POLICY_URL } from '../legal/links';
import { TextField } from '../member/Field';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { Section } from './Section';
import {
  ACCOUNT,
  DELETE_ACCOUNT,
  DELETE_ACCOUNT_BODY,
  DELETE_ACCOUNT_TITLE,
  DELETE_CONFIRM,
  DELETE_WORD,
  DELETE_WORD_LABEL,
  KEEP_ACCOUNT,
  PRIVACY_POLICY,
} from './settingsCopy';

/**
 * The privacy policy, and deleting the account. Deleting asks first, in a sheet that says what goes
 * and waits for DELETE to be typed (as restoring a backup waits for RESTORE). The session does the
 * deleting; once it has, nobody is signed in and the route guard moves the app to sign-in, so
 * nothing here navigates. If it could not, the sheet stays open and says why.
 */
export function AccountSection() {
  const { deleteAccount } = useSession();
  const [asking, setAsking] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function open() {
    setWord('');
    setProblem(null);
    setAsking(true);
  }

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await deleteAccount();
      setAsking(false);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title={ACCOUNT}>
      <Button
        label={PRIVACY_POLICY}
        icon={FileText}
        variant="secondary"
        onPress={() => void Linking.openURL(PRIVACY_POLICY_URL).catch(() => undefined)}
      />
      <Button label={DELETE_ACCOUNT} icon={Trash2} variant="danger" onPress={open} />

      <Sheet visible={asking} onClose={() => !busy && setAsking(false)}>
        <View style={styles.sheet}>
          <Text variant="title" accessibilityRole="header">
            {DELETE_ACCOUNT_TITLE}
          </Text>
          <Text>{DELETE_ACCOUNT_BODY}</Text>
          <TextField accessibilityLabel={DELETE_WORD_LABEL} placeholder={DELETE_WORD} autoCapitalize="characters" value={word} onChangeText={setWord} />
          {problem !== null ? (
            <Text accessibilityLiveRegion="polite" accessibilityRole="alert">
              {problem}
            </Text>
          ) : null}
          <Button
            label={DELETE_CONFIRM}
            variant="danger"
            loading={busy}
            disabled={word.trim().toUpperCase() !== DELETE_WORD}
            onPress={() => void confirm()}
          />
          <Button label={KEEP_ACCOUNT} variant="ghost" disabled={busy} onPress={() => setAsking(false)} />
        </View>
      </Sheet>
    </Section>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
});
