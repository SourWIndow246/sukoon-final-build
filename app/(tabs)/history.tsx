import { useMemo } from 'react';
import { useLocalSearchParams, useRoute } from 'expo-router';

import { HistoryScreen } from '../../src/history/HistoryScreen';

// The History tab. The result screen's "Export for your doctor" sends people here with
// ?memberId= for the person it is about. Everything the tab does lives in src/history.
export default function HistoryRoute() {
  const route = useRoute();
  const params = useLocalSearchParams<{ memberId?: string | string[] }>();
  const memberId = Array.isArray(params.memberId) ? params.memberId[0] : params.memberId;

  // Each link to the tab brings a new `route.params`, even one with the same ?memberId= as the
  // last, so a new link is told apart from "nothing new" by that, not by the id. The memo is
  // keyed on it on purpose: the id is read fresh whenever it changes.
  const link = useMemo(
    () => ({ memberId: memberId === '' ? undefined : memberId }),
    [route.params],
  );

  return <HistoryScreen link={link} />;
}
