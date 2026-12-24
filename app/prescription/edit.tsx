import { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useDb } from '../../src/db/DbProvider';
import { listMembers } from '../../src/db/members';
import { getPrescription } from '../../src/db/prescriptions';
import { useLang } from '../../src/i18n';
import { readDraft } from '../../src/prescriptions/draft';
import { prescriptionCopy } from '../../src/prescriptions/prescriptionCopy';
import { PrescriptionForm } from '../../src/prescriptions/PrescriptionForm';
import { PrescriptionProblem } from '../../src/prescriptions/PrescriptionProblem';
import { RetryIcon } from '../../src/ui/icons';
import { useFocusLoad } from '../../src/ui/useFocusLoad';
import { useOpenOnce } from '../../src/ui/useOpenOnce';

// Corrects a saved prescription, whose it is included.
export default function EditPrescription() {
  const db = useDb();
  const router = useRouter();
  const once = useOpenOnce();
  const words = prescriptionCopy(useLang());
  const { id = '', draft: recovered } = useLocalSearchParams<{ id?: string; draft?: string }>();
  const { data, error, reload } = useFocusLoad(async () => {
    const [members, existing, draft] = await Promise.all([
      listMembers(db),
      getPrescription(db, id),
      recovered === undefined ? null : readDraft(db),
    ]);
    // It can belong to someone who has died since, and must be able to stay theirs.
    return { members: members.filter((m) => !m.passedAway || m.id === existing?.memberId), existing, draft };
  }, [db, id, recovered]);

  const close = useCallback(() => once(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'))), [once, router]);

  if (data === null) {
    return error ? (
      <PrescriptionProblem onBack={close} message={words.failed} action={{ label: words.retry, icon: RetryIcon, press: reload }} />
    ) : (
      <PrescriptionProblem onBack={close} />
    );
  }
  if (data.existing === null) return <PrescriptionProblem onBack={close} message={words.missing} />;
  return <PrescriptionForm existing={data.existing} members={data.members} draft={data.draft} onClose={close} />;
}
