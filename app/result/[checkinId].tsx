import { useLocalSearchParams } from 'expo-router';

import { ResultScreen } from '../../src/result/ResultScreen';

// A finished check-in's result, pushed over everything else from the chat's finished card (and,
// later, from History). Everything it does lives in src/result.
export default function ResultRoute() {
  const params = useLocalSearchParams<{ checkinId?: string | string[] }>();
  const checkinId = (Array.isArray(params.checkinId) ? params.checkinId[0] : params.checkinId) ?? '';

  return <ResultScreen checkinId={checkinId} />;
}
