import { useRef, useState } from 'react';
import { useNavigation, useRouter } from 'expo-router';

import { deleteCheckin, setDoctorFeedback } from '../db/checkins';
import { useDb } from '../db/DbProvider';
import { exportFailed, exportMemberReport } from '../export/exportMemberReport';
import { DeleteCheckinSheet } from '../history/DeleteCheckinSheet';
import { deletedToast, deleteFailed } from '../history/historyCopy';
import { useLang } from '../i18n';
import { ChatIcon, RetryIcon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { useToast } from '../ui/Toast';
import { useFocusLoad } from '../ui/useFocusLoad';
import { useOpenOnce } from '../ui/useOpenOnce';
import { ResultProblem } from './ResultProblem';
import { ResultView } from './ResultView';
import { doctorSaved } from './doctorCopy';
import { firstLook } from './firstLook';
import { screensAbout } from './leaveDeleted';
import { loadResult } from './loadResult';
import { finishChat, missingResult, readChat, resultLoadFailed, tryAgain, unfinishedResult } from './resultCopy';

type ResultScreenProps = {
  checkinId: string;
  /** Opened from History, where a result is only being looked at again. */
  fromHistory?: boolean;
};

/**
 * The result of one check-in, opened from the chat's finished card or from History. It reads the
 * check-in and shows the result, or says plainly why there is none and the way out.
 */
export function ResultScreen({ checkinId, fromHistory = false }: ResultScreenProps) {
  const db = useDb();
  const router = useRouter();
  const navigation = useNavigation();
  const toast = useToast();
  const once = useOpenOnce();
  const appLang = useLang();

  // Settled by the first read and kept, so reading again never plays the lantern a second time.
  const fresh = useRef<boolean | null>(null);
  const { data, error, loading, reload } = useFocusLoad(async () => {
    const result = await loadResult(db, checkinId, appLang);
    const now = new Date();
    if (result.status === 'found') fresh.current ??= firstLook(result.checkin, fromHistory, now);
    return { result, now, fresh: fresh.current === true };
  }, [db, checkinId, appLang]);

  const [askingToDelete, setAskingToDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Normally there is a screen underneath to return to; a link straight to a result has none.
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'));
  const close = () => once(leave);
  // The chat it came from would still show the check-in that is gone, so that goes with it.
  const leaveDeleted = () => {
    const state = navigation.getState();
    const about = screensAbout(state?.routes.slice(0, state.index + 1).map((route) => route.name) ?? []);
    if (about === null) router.replace('/(tabs)/family');
    else router.dismiss(about);
  };

  // Nothing to show yet: not the result, and not a message that might turn out wrong.
  if (data === null) {
    if (!error) return <Screen>{null}</Screen>;
    return (
      <ResultProblem
        title={resultLoadFailed(appLang)}
        lang={appLang}
        action={{ label: tryAgain(appLang), onPress: reload, busy: loading, icon: RetryIcon }}
        onBack={close}
      />
    );
  }

  const { result } = data;
  if (result.status === 'missing') return <ResultProblem title={missingResult(appLang)} lang={appLang} onBack={close} />;

  if (result.status === 'unfinished') {
    const { id, passedAway } = result.member;
    const chat = `/chat/${encodeURIComponent(id)}?checkin=${encodeURIComponent(checkinId)}` as const;
    return (
      <ResultProblem
        title={unfinishedResult(appLang)}
        lang={appLang}
        maybeRed={!passedAway}
        action={{ label: passedAway ? readChat(appLang) : finishChat(appLang), onPress: () => once(() => router.push(chat)), icon: ChatIcon }}
        onBack={close}
      />
    );
  }

  const { checkin, member, suggestion, lang } = result;

  async function confirmDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteCheckin(db, checkin.id);
    } catch {
      setDeleting(false);
      setDeleteError(deleteFailed(lang));
      return;
    }
    setAskingToDelete(false);
    toast.show(deletedToast(lang), 'success');
    leaveDeleted();
  }

  return (
    <>
      <ResultView
        member={member}
        suggestion={suggestion}
        lang={lang}
        practice={checkin.practice}
        complaint={checkin.complaint}
        startedAt={checkin.startedAt}
        now={data.now}
        fresh={data.fresh}
        weather={checkin.weather}
        doctorFeedback={checkin.doctorFeedback}
        onSaveFeedback={async (feedback) => {
          await setDoctorFeedback(db, checkin.id, feedback);
          reload();
          toast.show(doctorSaved(lang), 'success');
        }}
        onShare={async () => {
          // It never throws: false means the PDF could not be made or shared.
          if (!(await exportMemberReport(db, member.id, new Date(), lang))) toast.show(exportFailed(lang), 'error');
        }}
        onDelete={() => {
          setDeleteError(null);
          setAskingToDelete(true);
        }}
        onBack={close}
      />
      <DeleteCheckinSheet
        visible={askingToDelete}
        lang={lang}
        busy={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setAskingToDelete(false)}
      />
    </>
  );
}
