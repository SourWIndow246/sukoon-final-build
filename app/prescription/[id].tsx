import { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useDb } from '../../src/db/DbProvider';
import { listMembers } from '../../src/db/members';
import { getPrescription } from '../../src/db/prescriptions';
import { useLang } from '../../src/i18n';
import { prescriptionCopy } from '../../src/prescriptions/prescriptionCopy';
import { PrescriptionPage } from '../../src/prescriptions/PrescriptionPage';
import { PrescriptionProblem } from '../../src/prescriptions/PrescriptionProblem';
import { RetryIcon } from '../../src/ui/icons';
import { useFocusLoad } from '../../src/ui/useFocusLoad';
import { useOpenOnce } from '../../src/ui/useOpenOnce';

// One prescription. It reads again on return, so a correction shows.
export default function OnePrescription() {
  const db = useDb();
  const router = useRouter();
  const once = useOpenOnce();
  const words = prescriptionCopy(useLang());
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useFocusLoad(async () => {
    const [members, prescription] = await Promise.all([listMembers(db), getPrescription(db, id)]);
    return { prescription, member: members.find((m) => m.id === prescription?.memberId) };
  }, [db, id]);

  const close = useCallback(() => once(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'))), [once, router]);

  if (data === null) {
    return error ? (
      <PrescriptionProblem onBack={close} message={words.failed} action={{ label: words.retry, icon: RetryIcon, press: reload }} />
    ) : (
      <PrescriptionProblem onBack={close} />
    );
  }
  if (data.prescription === null) return <PrescriptionProblem onBack={close} message={words.missing} />;
  return <PrescriptionPage prescription={data.prescription} member={data.member} onBack={close} />;
}
