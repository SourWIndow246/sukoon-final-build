import { useLocalSearchParams } from 'expo-router';

import { HistoryScreen } from '../../src/history/HistoryScreen';

// The History tab. The result screen's "Export for your doctor" sends people here with
// ?memberId= for the person it is about. Everything the tab does lives in src/history.
export default function HistoryRoute() {
  const params = useLocalSearchParams<{ memberId?: string | string[] }>();
  const memberId = Array.isArray(params.memberId) ? params.memberId[0] : params.memberId;

  return <HistoryScreen memberId={memberId === '' ? undefined : memberId} />;
}
