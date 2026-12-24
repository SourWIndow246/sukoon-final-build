import { useRouter } from 'expo-router';

import type { Lang, Member } from '../../domain/types';
import { startChat } from '../../history/historyCopy';
import { Button } from '../../ui/Button';
import { ChatIcon } from '../../ui/icons';
import { useOpenOnce } from '../../ui/useOpenOnce';
import { personCopy } from './personCopy';

/** The one thing most people open this page to do. Not offered for someone who has died. */
export function CareChatHero({ member, isYou, lang }: { member: Member; isYou: boolean; lang: Lang }) {
  const router = useRouter();
  const once = useOpenOnce();
  if (member.passedAway) return null;

  return (
    <Button
      label={startChat(lang)}
      hint={personCopy(lang).chatHint(member.name, isYou)}
      size="large"
      icon={ChatIcon}
      onPress={() => once(() => router.push(`/chat/${encodeURIComponent(member.id)}`))}
      testID="start-care-chat"
    />
  );
}
