import { useRouter } from 'expo-router';

import { setDoctorFeedback } from '../db/checkins';
import { useDb } from '../db/DbProvider';
import { useLang } from '../i18n';
import { Screen } from '../ui/Screen';
import { useFocusLoad } from '../ui/useFocusLoad';
import { ResultProblem } from './ResultProblem';
import { ResultView } from './ResultView';
import { CONTINUE_CHAT, LOAD_FAILED, MISSING, UNFINISHED } from './resultCopy';
import { loadResult } from './loadResult';

/**
 * The result of one check-in, opened from the chat's finished card or from History. It reads the
 * check-in and shows the result, or says plainly why there is none and the way out.
 */
export function ResultScreen({ checkinId }: { checkinId: string }) {
  const db = useDb();
  const router = useRouter();
  const lang = useLang();
  const { data, error, loading, reload } = useFocusLoad(() => loadResult(db, checkinId, lang), [db, checkinId, lang]);

  // Normally there is a screen underneath to return to; a link straight to a result has none.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'));

  // Nothing to show yet: not the result, and not a message that might turn out wrong.
  if (data === null) {
    if (!error) return <Screen>{null}</Screen>;
    return (
      <ResultProblem
        title={LOAD_FAILED}
        action={{ label: 'Try again', onPress: reload, busy: loading }}
        onBack={close}
      />
    );
  }

  if (data.status === 'missing') return <ResultProblem title={MISSING} onBack={close} />;

  if (data.status === 'unfinished') {
    return (
      <ResultProblem
        title={UNFINISHED}
        action={{ label: CONTINUE_CHAT, onPress: () => router.push(`/chat/${encodeURIComponent(data.memberId)}`) }}
        onBack={close}
      />
    );
  }

  return (
    <ResultView
      member={data.member}
      suggestion={data.suggestion}
      lang={data.lang}
      practice={data.checkin.practice}
      weather={data.checkin.weather}
      doctorFeedback={data.checkin.doctorFeedback}
      onSaveFeedback={async (feedback) => {
        await setDoctorFeedback(db, data.checkin.id, feedback);
        reload();
      }}
      onBack={close}
    />
  );
}
