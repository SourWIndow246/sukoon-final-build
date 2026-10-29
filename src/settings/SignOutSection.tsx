import { useState } from 'react';
import { LogOut } from 'lucide-react-native';

import { useSession } from '../auth/SessionProvider';
import { useDb } from '../db/DbProvider';
import { deleteSavedReports } from '../export/reportFiles';
import { Button } from '../ui/Button';
import { ConfirmSheet } from './ConfirmSheet';
import {
  SIGN_OUT,
  SIGN_OUT_FAILED,
  SIGN_OUT_NO,
  SIGN_OUT_QUESTION,
  SIGN_OUT_YES,
} from './settingsCopy';

/**
 * Sign out of this phone, after asking. It deletes the doctor-report PDF made last (so the next
 * account on the phone never inherits a file full of someone's health story), and then only ends
 * the session: the route guard sees nobody is signed in and moves the app to sign-in, so nothing
 * here navigates. The file goes first because the account's database closes with the session.
 */
export function SignOutSection() {
  const db = useDb();
  const { signOut } = useSession();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError(null);
    // Never throws, and a file that will not go must not keep anyone signed in.
    await deleteSavedReports(db);
    try {
      await signOut();
    } catch {
      setError(SIGN_OUT_FAILED);
      setBusy(false);
      return;
    }
    setBusy(false);
    setAsking(false);
  }

  return (
    <>
      <Button
        label={SIGN_OUT}
        variant="secondary"
        icon={LogOut}
        onPress={() => {
          setError(null);
          setAsking(true);
        }}
      />
      <ConfirmSheet
        visible={asking}
        question={SIGN_OUT_QUESTION}
        confirmLabel={SIGN_OUT_YES}
        cancelLabel={SIGN_OUT_NO}
        onConfirm={() => void confirm()}
        onCancel={() => setAsking(false)}
        busy={busy}
        error={error}
      />
    </>
  );
}
