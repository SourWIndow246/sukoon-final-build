import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { getRandomBytes } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ArchiveRestore, ShieldCheck } from 'lucide-react-native';

import {
  BACKUP,
  BACKUP_FAILED,
  BACKUP_HINT,
  BACKUP_MADE,
  CANCEL,
  LOCK_AND_SHARE,
  LOCKING,
  MAKE_BACKUP,
  MIN_PASSWORD,
  NEWER_BACKUP,
  NOT_A_BACKUP,
  OPEN_BACKUP,
  OPENING,
  PASSWORD,
  PASSWORD_AGAIN,
  PASSWORD_MISMATCH,
  PASSWORD_SHORT,
  PASSWORD_WARNING,
  RESTORE_BACKUP,
  RESTORE_CONFIRM,
  RESTORE_FAILED,
  RESTORE_QUESTION,
  RESTORE_WORD,
  RESTORED,
  WRONG_PASSWORD,
  backupFileName,
} from '../backup/backupCopy';
import { BackupError, openBackup, sealBackup } from '../backup/envelope';
import { restoreSnapshot, takeSnapshot } from '../backup/snapshot';
import { useAccountId, useDb } from '../db/DbProvider';
import { getSetting } from '../db/settings';
import { isLang, useRestoreLang } from '../i18n';
import { TextField } from '../member/Field';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { Section } from './Section';

/** What the open sheet is doing. */
type Step =
  | { kind: 'closed' }
  | { kind: 'make' }
  | { kind: 'unlock'; text: string }
  | { kind: 'confirm'; snapshot: unknown };

function problemText(error: unknown): string {
  if (!(error instanceof BackupError)) return NOT_A_BACKUP;
  if (error.reason === 'password') return WRONG_PASSWORD;
  if (error.reason === 'newer') return NEWER_BACKUP;
  return NOT_A_BACKUP;
}

/**
 * Back up and restore: one password-locked file, shared through the share sheet and picked back
 * with the file picker. Nothing goes to a server. Restoring replaces this account's data and asks
 * for RESTORE to be typed first.
 */
export function BackupSection() {
  const db = useDb();
  const accountId = useAccountId();
  const toast = useToast();
  const restoreLang = useRestoreLang();
  const [step, setStep] = useState<Step>({ kind: 'closed' });
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function open(next: Step) {
    setPassword('');
    setAgain('');
    setWord('');
    setProblem(null);
    setStep(next);
  }
  const close = () => !busy && setStep({ kind: 'closed' });

  async function make() {
    if (password.length < MIN_PASSWORD) return setProblem(PASSWORD_SHORT);
    if (password !== again) return setProblem(PASSWORD_MISMATCH);
    setBusy(true);
    setProblem(null);
    try {
      const sealed = await sealBackup(JSON.stringify(await takeSnapshot(db, accountId)), password, { random: getRandomBytes });
      const file = new File(Paths.cache, backupFileName(new Date()));
      if (file.exists) file.delete();
      await file.write(sealed);
      setStep({ kind: 'closed' });
      await Sharing.shareAsync(file.uri, { mimeType: 'application/octet-stream', dialogTitle: MAKE_BACKUP });
      toast.show(BACKUP_MADE);
    } catch {
      setProblem(BACKUP_FAILED);
    } finally {
      setBusy(false);
    }
  }

  async function pick() {
    try {
      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
      const uri = picked.canceled ? undefined : picked.assets?.[0]?.uri;
      if (uri === undefined) return;
      open({ kind: 'unlock', text: await new File(uri).text() });
    } catch {
      toast.show(NOT_A_BACKUP);
    }
  }

  async function unlock(text: string) {
    setBusy(true);
    setProblem(null);
    try {
      const snapshot: unknown = JSON.parse(await openBackup(text, password));
      setWord('');
      setStep({ kind: 'confirm', snapshot });
    } catch (error) {
      setProblem(problemText(error));
    } finally {
      setBusy(false);
    }
  }

  async function restore(snapshot: unknown) {
    setBusy(true);
    setProblem(null);
    try {
      await restoreSnapshot(db, accountId, snapshot);
      // The backup brings its own language. Everything is restored by now, so a failed read changes nothing.
      const saved = await getSetting(db, 'language').catch(() => null);
      if (isLang(saved)) restoreLang(saved);
      setStep({ kind: 'closed' });
      toast.show(RESTORED);
    } catch (error) {
      setProblem(error instanceof BackupError ? problemText(error) : RESTORE_FAILED);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title={BACKUP}>
      <Text muted>{BACKUP_HINT}</Text>
      <Button label={MAKE_BACKUP} icon={ShieldCheck} variant="secondary" onPress={() => open({ kind: 'make' })} />
      <Button label={RESTORE_BACKUP} icon={ArchiveRestore} variant="secondary" onPress={() => void pick()} />

      <Sheet visible={step.kind !== 'closed'} onClose={close}>
        <View style={styles.sheet} testID="backup-sheet">
          {step.kind === 'make' ? (
            <>
              <Text variant="title" accessibilityRole="header">
                {MAKE_BACKUP}
              </Text>
              <Text>{PASSWORD_WARNING}</Text>
              <TextField accessibilityLabel={PASSWORD} placeholder={PASSWORD} secureTextEntry value={password} onChangeText={setPassword} />
              <TextField accessibilityLabel={PASSWORD_AGAIN} placeholder={PASSWORD_AGAIN} secureTextEntry value={again} onChangeText={setAgain} />
              {busy ? <Text accessibilityLiveRegion="polite">{LOCKING}</Text> : null}
              <Button label={LOCK_AND_SHARE} loading={busy} onPress={() => void make()} />
            </>
          ) : null}
          {step.kind === 'unlock' ? (
            <>
              <Text variant="title" accessibilityRole="header">
                {RESTORE_BACKUP}
              </Text>
              <TextField accessibilityLabel={PASSWORD} placeholder={PASSWORD} secureTextEntry value={password} onChangeText={setPassword} />
              {busy ? <Text accessibilityLiveRegion="polite">{OPENING}</Text> : null}
              <Button label={OPEN_BACKUP} loading={busy} onPress={() => void unlock(step.text)} />
            </>
          ) : null}
          {step.kind === 'confirm' ? (
            <>
              <Text variant="title" accessibilityRole="header">
                {RESTORE_BACKUP}
              </Text>
              <Text>{RESTORE_QUESTION}</Text>
              <TextField accessibilityLabel={RESTORE_WORD} autoCapitalize="characters" value={word} onChangeText={setWord} />
              <Button
                label={RESTORE_CONFIRM}
                variant="danger"
                loading={busy}
                disabled={word.trim().toUpperCase() !== RESTORE_WORD}
                onPress={() => void restore(step.snapshot)}
              />
            </>
          ) : null}
          {problem !== null ? (
            <Text accessibilityLiveRegion="polite" accessibilityRole="alert">
              {problem}
            </Text>
          ) : null}
          <Button label={CANCEL} variant="ghost" disabled={busy} onPress={close} />
        </View>
      </Sheet>
    </Section>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
});
