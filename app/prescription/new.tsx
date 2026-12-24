import { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useDb } from '../../src/db/DbProvider';
import { listMembers } from '../../src/db/members';
import { livingMembers } from '../../src/domain/family';
import { useLang } from '../../src/i18n';
import { readDraft } from '../../src/prescriptions/draft';
import { prescriptionCopy } from '../../src/prescriptions/prescriptionCopy';
import { PrescriptionForm } from '../../src/prescriptions/PrescriptionForm';
import { PrescriptionProblem } from '../../src/prescriptions/PrescriptionProblem';
import { AddPersonIcon, RetryIcon } from '../../src/ui/icons';
import { useFocusLoad } from '../../src/ui/useFocusLoad';
import { useOpenOnce } from '../../src/ui/useOpenOnce';

// Opens over whichever screen asked for it. A `memberId` in the link chooses who it is for; `draft`
// means Android closed Sukoon behind the camera, and what was filled in is put back.
export default function NewPrescription() {
  const db = useDb();
  const router = useRouter();
  const once = useOpenOnce();
  const words = prescriptionCopy(useLang());
  const params = useLocalSearchParams<{ memberId?: string; draft?: string }>();
  const { data, error, reload } = useFocusLoad(async () => {
    const [members, draft] = await Promise.all([listMembers(db), params.draft === undefined ? null : readDraft(db)]);
    return { members: livingMembers(members), draft };
  }, [db, params.draft]);

  // Normally there is a screen underneath to return to; a link straight to the form has none.
  const close = useCallback(() => once(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/chat'))), [once, router]);

  if (data === null) {
    return error ? (
      <PrescriptionProblem onBack={close} message={words.failed} action={{ label: words.retry, icon: RetryIcon, press: reload }} />
    ) : (
      <PrescriptionProblem onBack={close} />
    );
  }
  if (data.members.length === 0) {
    const add = () => once(() => router.push('/member/edit'));
    return <PrescriptionProblem onBack={close} message={words.noMembers} action={{ label: words.addMember, icon: AddPersonIcon, press: add }} />;
  }
  return <PrescriptionForm initialMemberId={params.memberId} members={data.members} draft={data.draft} onClose={close} />;
}
