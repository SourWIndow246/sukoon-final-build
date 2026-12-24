import { useState } from 'react';

import { useSession } from '../auth/SessionProvider';
import { useDb } from '../db/DbProvider';
import { deleteSavedReports } from '../export/reportFiles';
import { useLang } from '../i18n';
import { Button } from '../ui/Button';
import { LogoutIcon } from '../ui/icons';
import { ConfirmSheet } from './ConfirmSheet';
import { signOut as title, signOutFailed, signOutNo, signOutQuestion, signOutYes } from './settingsCopy';

/**
 * Sign out of this phone, after asking. It deletes the doctor-report PDF made last (so the next
 * account on the phone never inherits a file full of someone's health story), and then only ends
 * the session: the route guard sees nobody is signed in and moves the app to sign-in, so nothing
 * here navigates. The file goes first because the account's database closes with the session.
 */
export function SignOutSection() {
  const db = useDb();
  const lang = useLang();
  const { signOut } = useSession();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    // Never throws, and a file that will not go must not keep anyone signed in.
    await deleteSavedReports(db);
    try {
      await signOut();
    } catch {
      setFailed(true);
      setBusy(false);
      return;
    }
    setBusy(false);
    setAsking(false);
  }

  return (
    <>
      <Button
        label={title(lang)}
        variant="secondary"
        icon={LogoutIcon}
        onPress={() => {
          setFailed(false);
          setAsking(true);
        }}
      />
      <ConfirmSheet
        visible={asking}
        title={title(lang)}
        question={signOutQuestion(lang)}
        confirmLabel={signOutYes(lang)}
        cancelLabel={signOutNo(lang)}
        onConfirm={() => void confirm()}
        onCancel={() => setAsking(false)}
        busy={busy}
        error={failed ? signOutFailed(lang) : null}
      />
    </>
  );
}
