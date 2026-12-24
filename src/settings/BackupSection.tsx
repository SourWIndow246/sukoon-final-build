import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { getRandomBytes } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import {
  backupFailed,
  backupFileName,
  backupHint,
  backupTitle,
  cancel,
  fileNotRead,
  isRestoreWord,
  keptToast,
  lockAndShare,
  locking,
  makeBackup,
  newerBackup,
  notABackup,
  notKeptToast,
  notSavedTitle,
  openBackupLabel,
  opening,
  password as passwordLabel,
  passwordAgain,
  passwordEasy,
  passwordHelp,
  passwordMismatch,
  passwordShort,
  passwordWarning,
  photosNotInside,
  restoreBackup,
  restoreConfirm,
  restored,
  restoreFailed,
  restoreQuestion,
  restoreTurnsAiOn,
  restoreTypeWord,
  savedBody,
  savedTitle,
  savedYes,
  shareAgain,
  shareFailed,
  unlockHelp,
  whatIsInside,
  wrongPassword,
} from '../backup/backupCopy';
import { BackupError, openBackup, readEnvelope, sealBackup } from '../backup/envelope';
import { passwordProblem } from '../backup/password';
import { backupContents, photosLeftOut, restoreSnapshot, takeSnapshot, type BackupContents } from '../backup/snapshot';
import { useAccountId, useDb } from '../db/DbProvider';
import { getSetting } from '../db/settings';
import type { Lang } from '../domain/types';
import { isLang, useLang, useRestoreLang } from '../i18n';
import { TextField } from '../member/Field';
import { DEFAULT_THEME_MODE, isThemeMode, useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { BackupIcon, RestoreIcon } from '../ui/icons';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { Notice } from './Notice';
import { PasswordField, ShowPassword } from './PasswordField';
import { Section } from './Section';

/** What the open sheet is doing. */
type Step =
  | { kind: 'make' }
  /**
   * The locked file was handed to the phone; only the person knows whether it was kept. `opened` once the
   * phone has shown its list of places, even if a later try `failed`.
   */
  | { kind: 'saved'; file: LockedFile; opened: boolean; failed: boolean }
  | { kind: 'unlock' }
  | { kind: 'confirm'; contents: BackupContents };

/** A backup that was made, and how many prescription photos could not go into it. */
type LockedFile = { uri: string; photosLeftOut: number };

/** What went wrong, and which box it is about: it is said right under that one. */
type Problem = { at: 'password' | 'again' | 'sheet'; text: string };

/** What is wrong with a file, or `otherwise` when the file is not what went wrong. */
function problemText(error: unknown, lang: Lang, otherwise: string): string {
  if (error instanceof SyntaxError) return notABackup(lang);
  if (!(error instanceof BackupError)) return otherwise;
  if (error.reason === 'password') return wrongPassword(lang);
  return error.reason === 'newer' ? newerBackup(lang) : notABackup(lang);
}

/**
 * Back up and restore: one password-locked file, handed over through the share sheet and picked back
 * with the file picker. Nothing goes to a server. Android never says whether a shared file was kept, so
 * after sharing the person is asked, and nothing here claims a backup that may not exist. Restoring
 * replaces this account's data, says first what the file holds, and asks for a word to be typed.
 */
export function BackupSection({ onRestored }: { onRestored: () => void }) {
  const db = useDb();
  const accountId = useAccountId();
  const toast = useToast();
  const lang = useLang();
  const restoreLang = useRestoreLang();
  const { restoreMode, restoreEasyReading } = useTheme();
  const [visible, setVisible] = useState(false);
  // Kept while the sheet slides away, so it does not empty on its way out.
  const [step, setStep] = useState<Step>({ kind: 'make' });
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [shown, setShown] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  // The picked file's text, then everything that was inside it: tens of megabytes of health records, so
  // it is let go as soon as the sheet closes, and `step` keeps only what the sheet shows.
  const held = useRef<unknown>(null);
  // A second press before the phone has opened its file picker would be refused as an error.
  const picking = useRef(false);

  function open(next: Step) {
    setPassword('');
    setAgain('');
    setShown(false);
    setWord('');
    setProblem(null);
    setStep(next);
    setVisible(true);
  }

  function close() {
    setVisible(false);
    // The password is not needed again, and nothing should hold it.
    setPassword('');
    setAgain('');
    held.current = null;
    if (step.kind === 'saved') toast.show(notKeptToast(lang));
  }

  const typed = (set: (text: string) => void) => (text: string) => {
    setProblem(null);
    set(text);
  };

  /** Hand the locked file to the phone. The sheet stays, so whatever happens is said in it. */
  async function share(file: LockedFile, openedBefore: boolean) {
    try {
      await Sharing.shareAsync(file.uri, { mimeType: 'application/octet-stream', dialogTitle: makeBackup(lang) });
      setStep({ kind: 'saved', file, opened: true, failed: false });
    } catch {
      setStep({ kind: 'saved', file, opened: openedBefore, failed: true });
    }
  }

  async function working(work: () => Promise<void>, failed: (error: unknown) => string) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem({ at: 'sheet', text: failed(error) });
    } finally {
      setBusy(false);
    }
  }

  function make() {
    const wrong = passwordProblem(password);
    if (wrong !== null) return setProblem({ at: 'password', text: (wrong === 'short' ? passwordShort : passwordEasy)(lang) });
    if (password.normalize('NFC') !== again.normalize('NFC')) return setProblem({ at: 'again', text: passwordMismatch(lang) });
    void working(
      async () => {
        const snapshot = await takeSnapshot(db, accountId);
        const sealed = await sealBackup(JSON.stringify(snapshot), password, { random: getRandomBytes });
        const file = new File(Paths.cache, backupFileName(new Date()));
        if (file.exists) file.delete();
        await file.write(sealed);
        await share({ uri: file.uri, photosLeftOut: photosLeftOut(snapshot) }, false);
      },
      () => backupFailed(lang),
    );
  }

  async function pick() {
    if (picking.current) return;
    picking.current = true;
    try {
      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
      const uri = picked.canceled ? undefined : picked.assets?.[0]?.uri;
      if (uri === undefined) return;
      const text = await new File(uri).text();
      readEnvelope(text); // a file that is no backup is said to be one before a password is asked for
      open({ kind: 'unlock' });
      held.current = text;
    } catch (error) {
      toast.show(problemText(error, lang, fileNotRead(lang)), 'error');
    } finally {
      picking.current = false;
    }
  }

  const unlock = () =>
    working(
      async () => {
        if (typeof held.current !== 'string') return; // the sheet is on its way out
        const snapshot: unknown = JSON.parse(await openBackup(held.current, password));
        const contents = await backupContents(db, snapshot);
        setWord('');
        setPassword('');
        held.current = snapshot;
        setStep({ kind: 'confirm', contents });
      },
      (error) => problemText(error, lang, fileNotRead(lang)),
    );

  /**
   * The backup brings its own language, look and text size, and the choices the switches show. Everything
   * is restored by now, so one that cannot be read only leaves what is on the screen.
   */
  async function showRestored(): Promise<Lang> {
    const read = (key: 'language' | 'appearance' | 'easyReading') => getSetting(db, key).catch(() => undefined);
    const [savedLang, look, easy] = await Promise.all([read('language'), read('appearance'), read('easyReading')]);
    if (isLang(savedLang)) restoreLang(savedLang);
    if (look !== undefined) restoreMode(isThemeMode(look) ? look : DEFAULT_THEME_MODE);
    if (easy !== undefined) restoreEasyReading(easy === 'on');
    onRestored();
    return isLang(savedLang) ? savedLang : lang;
  }

  const restore = () =>
    working(
      async () => {
        if (held.current === null) return; // the sheet is on its way out
        await restoreSnapshot(db, accountId, held.current);
        held.current = null;
        const now = await showRestored();
        setVisible(false);
        toast.show(restored(now), 'success');
      },
      (error) => problemText(error, lang, restoreFailed(lang)),
    );

  const restoring = step.kind === 'unlock' || step.kind === 'confirm';
  const title = step.kind === 'saved' ? (step.opened ? savedTitle : notSavedTitle)(lang) : restoring ? restoreBackup(lang) : makeBackup(lang);
  const said = (at: Problem['at']) => (problem?.at === at ? <Notice text={problem.text} /> : null);
  const cancelButton = <Button label={cancel(lang)} variant="ghost" disabled={busy} onPress={close} />;

  return (
    <Section title={backupTitle(lang)} icon={BackupIcon}>
      <Text>{backupHint(lang)}</Text>
      <Button label={makeBackup(lang)} icon={BackupIcon} onPress={() => open({ kind: 'make' })} />
      <Button label={restoreBackup(lang)} icon={RestoreIcon} variant="secondary" onPress={() => void pick()} />

      <Sheet visible={visible} onClose={close} title={title} dismissable={!busy}>
        <View style={styles.sheet} testID="backup-sheet">
          {step.kind === 'make' ? (
            <>
              <Text>{passwordHelp(lang)}</Text>
              <PasswordField label={passwordLabel(lang)} value={password} shown={shown} fresh onChangeText={typed(setPassword)} />
              {said('password')}
              <PasswordField label={passwordAgain(lang)} value={again} shown={shown} fresh onChangeText={typed(setAgain)} />
              {said('again')}
              <ShowPassword shown={shown} onToggle={() => setShown(!shown)} />
              <Text variant="label">{passwordWarning(lang)}</Text>
              {said('sheet')}
              {busy ? <Text accessibilityLiveRegion="polite">{locking(lang)}</Text> : null}
              <Button label={lockAndShare(lang)} loading={busy} onPress={make} />
              {cancelButton}
            </>
          ) : null}
          {step.kind === 'saved' ? (
            <>
              {step.opened ? <Text>{savedBody(lang)}</Text> : null}
              {step.file.photosLeftOut > 0 ? <Notice text={photosNotInside(step.file.photosLeftOut, lang)} /> : null}
              {step.failed ? <Notice text={shareFailed(lang)} /> : null}
              {step.opened ? (
                <Button
                  label={savedYes(lang)}
                  disabled={busy}
                  onPress={() => {
                    setVisible(false);
                    setPassword('');
                    setAgain('');
                    toast.show(keptToast(lang), 'success');
                  }}
                />
              ) : null}
              <Button
                label={shareAgain(lang)}
                variant={step.opened ? 'secondary' : 'primary'}
                loading={busy}
                onPress={() => void working(() => share(step.file, step.opened), () => shareFailed(lang))}
              />
            </>
          ) : null}
          {step.kind === 'unlock' ? (
            <>
              <Text>{unlockHelp(lang)}</Text>
              <PasswordField label={passwordLabel(lang)} value={password} shown={shown} onChangeText={typed(setPassword)} />
              <ShowPassword shown={shown} onToggle={() => setShown(!shown)} />
              {said('sheet')}
              {busy ? <Text accessibilityLiveRegion="polite">{opening(lang)}</Text> : null}
              <Button label={openBackupLabel(lang)} loading={busy} disabled={password === ''} onPress={() => void unlock()} />
              {cancelButton}
            </>
          ) : null}
          {step.kind === 'confirm' ? (
            <>
              <Text variant="label">{whatIsInside(step.contents, lang)}</Text>
              {step.contents.photosLeftOut > 0 ? <Notice text={photosNotInside(step.contents.photosLeftOut, lang)} /> : null}
              <Text>{restoreQuestion(lang)}</Text>
              {step.contents.ai ? <Text>{restoreTurnsAiOn(lang)}</Text> : null}
              <Text variant="label">{restoreTypeWord(lang)}</Text>
              <TextField
                accessibilityLabel={restoreTypeWord(lang)}
                autoCapitalize="characters"
                autoCorrect={false}
                value={word}
                onChangeText={typed(setWord)}
              />
              {said('sheet')}
              <Button
                label={restoreConfirm(lang)}
                variant="danger"
                loading={busy}
                disabled={!isRestoreWord(word)}
                onPress={() => void restore()}
              />
              {cancelButton}
            </>
          ) : null}
        </View>
      </Sheet>
    </Section>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
});
