import { useLocalSearchParams } from 'expo-router';

import { CareChatScreen } from '../../src/chat/CareChatScreen';

// The care chat, opened from a person's page or from the Care chat tab. It is pushed over the tabs,
// so it has no tab bar. Everything it does lives in src/chat.
export default function CareChatRoute() {
  const params = useLocalSearchParams<{ memberId?: string | string[] }>();
  const memberId = (Array.isArray(params.memberId) ? params.memberId[0] : params.memberId) ?? '';

  return <CareChatScreen memberId={memberId} />;
}
