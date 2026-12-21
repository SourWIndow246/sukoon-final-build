import { useMemo } from 'react';
import { useLocalSearchParams } from 'expo-router';

import { HistoryScreen } from '../../src/history/HistoryScreen';

// The History tab. The result screen's "Export for your doctor" sends people here with
// ?memberId= for the person it is about. Everything the tab does lives in src/history.
export default function HistoryRoute() {
  const params = useLocalSearchParams<{ memberId?: string | string[]; at?: string | string[] }>();
  const memberId = Array.isArray(params.memberId) ? params.memberId[0] : params.memberId;

  // Each link to the tab carries its own `at`, even one with the same ?memberId= as the last, so a
  // new link is told apart from "nothing new" by that as well as by the id.
  const link = useMemo(
    () => ({ memberId: memberId === '' ? undefined : memberId }),
    [memberId, String(params.at)],
  );

  return <HistoryScreen link={link} />;
}
