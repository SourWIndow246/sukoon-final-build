import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '../auth/SessionProvider';
import { isDeleteWord } from '../history/DeleteCheckinSheet';
import { useLang } from '../i18n';
import { TextField } from '../member/Field';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { LogoutIcon, TrashIcon } from '../ui/icons';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { Notice } from './Notice';
import { Section } from './Section';
import {
  accountTitle,
  deleteAccount as deleteLabel,
  deleteBackupFirst,
  deleteBody,
  deleteConfirm,
  deleteProblem,
  deleteTitle,
  deleteTypeWord,
  keepAccount,
} from './settingsCopy';
import { SignOutSection } from './SignOutSection';

/**
 * Logging out, and deleting the account. Deleting asks first, in a sheet that says what goes and waits
 * for the word to be typed (as restoring a backup does). The session does the deleting; once it has,
 * nobody is signed in and the route guard moves the app to sign-in, so nothing here navigates. If it
 * could not, the sheet stays open and says why.
 */
export function AccountSection() {
  const { deleteAccount } = useSession();
  const lang = useLang();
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
      setProblem(deleteProblem(error, lang));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title={accountTitle(lang)} icon={LogoutIcon}>
      <SignOutSection />
      {/* Quiet on the page: the loud button is in the sheet, after the words that say what goes. */}
      <Button label={deleteLabel(lang)} icon={TrashIcon} variant="ghost" onPress={open} />

      <Sheet visible={asking} onClose={() => setAsking(false)} title={deleteTitle(lang)} dismissable={!busy}>
        <View style={styles.sheet}>
          <Text>{deleteBody(lang)}</Text>
          <Text>{deleteBackupFirst(lang)}</Text>
          <Text variant="label">{deleteTypeWord(lang)}</Text>
          <TextField
            accessibilityLabel={deleteTypeWord(lang)}
            autoCapitalize="characters"
            autoCorrect={false}
            value={word}
            onChangeText={setWord}
          />
          {problem === null ? null : <Notice text={problem} />}
          <Button
            label={deleteConfirm(lang)}
            icon={TrashIcon}
            variant="danger"
            loading={busy}
            disabled={!isDeleteWord(word)}
            onPress={() => void confirm()}
          />
          <Button label={keepAccount(lang)} variant="secondary" disabled={busy} onPress={() => setAsking(false)} />
        </View>
      </Sheet>
    </Section>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
});
