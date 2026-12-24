import { useLocalSearchParams } from 'expo-router';

import { ResultScreen } from '../../src/result/ResultScreen';

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// A finished check-in's result, pushed over everything else from the chat's finished card, Home, a
// person's page or History. History adds ?from=history, so the lantern does not play for a result that is
// only being looked at again. Everything it does lives in src/result.
export default function ResultRoute() {
  const params = useLocalSearchParams<{ checkinId?: string | string[]; from?: string | string[] }>();

  return <ResultScreen checkinId={first(params.checkinId) ?? ''} fromHistory={first(params.from) === 'history'} />;
}
