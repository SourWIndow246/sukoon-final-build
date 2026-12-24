import { useLocalSearchParams } from 'expo-router';

import { CareChatScreen } from '../../src/chat/CareChatScreen';

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// The care chat, opened from a person's page or from the Care chat tab. `?checkin=<id>` opens that
// unfinished check-in, from History or its result. It is pushed over the tabs, so it has no tab bar.
// Everything it does lives in src/chat.
export default function CareChatRoute() {
  const params = useLocalSearchParams<{ memberId?: string | string[]; checkin?: string | string[] }>();

  return <CareChatScreen memberId={one(params.memberId) ?? ''} checkinId={one(params.checkin) || undefined} />;
}
