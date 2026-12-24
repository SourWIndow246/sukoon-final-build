import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useDb } from '../../src/db/DbProvider';
import { listMembers } from '../../src/db/members';
import { getSetting } from '../../src/db/settings';
import type { Member } from '../../src/domain/types';
import { useLang } from '../../src/i18n';
import { personCopy } from '../../src/member/dashboard/personCopy';
import { MemberEditor } from '../../src/member/MemberEditor';
import { ProblemPage } from '../../src/member/ProblemPage';
import { isRelativeLink } from '../../src/member/relations';
import { RetryIcon } from '../../src/ui/icons';
import { useOpenOnce } from '../../src/ui/useOpenOnce';

type Family = { members: Member[]; selfId: string | null };

// Opens over whichever screen asked for it. With an `id` it edits that person (`step=health` opens on
// their health); without one it adds somebody new, and `relativeOf` with `link` says beside whom.
export default function EditMember() {
  const db = useDb();
  const router = useRouter();
  const once = useOpenOnce();
  const words = personCopy(useLang());
  const params = useLocalSearchParams<{ id?: string; relativeOf?: string; link?: string; step?: string }>();
  const id = params.id === '' ? undefined : params.id;

  // Read once, not each time the screen comes back into view: the form is not to change under anybody's hands.
  const [family, setFamily] = useState<Family | null>(null);
  const [failed, setFailed] = useState(false);
  // Bumped by "Try again" to read everything once more.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    Promise.all([listMembers(db), getSetting(db, 'selfId')]).then(
      ([members, selfId]) => live && setFamily({ members, selfId }),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [db, attempt]);

  // Normally there is a screen underneath to return to; a link straight to the form has none.
  const close = useCallback(() => once(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'))), [once, router]);

  if (family === null) {
    if (!failed) return <ProblemPage onBack={close} />;
    const retry = () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    };
    return <ProblemPage onBack={close} message={words.failed} action={{ label: words.retry, icon: RetryIcon, press: retry }} />;
  }

  const { members, selfId } = family;
  const existing = members.find((m) => m.id === id) ?? null;
  const base = members.find((m) => m.id === params.relativeOf);
  if ((id !== undefined && existing === null) || (params.relativeOf !== undefined && base === undefined)) {
    return <ProblemPage onBack={close} message={words.missing} />;
  }
  const beside = existing === null && base !== undefined && isRelativeLink(params.link) ? { base, link: params.link } : null;
  return (
    <MemberEditor
      // A link to another person is another form.
      key={`${id}-${params.relativeOf}-${params.link}`}
      existing={existing}
      members={members}
      selfId={selfId}
      beside={beside}
      startAtHealth={params.step === 'health'}
      onClose={close}
    />
  );
}
