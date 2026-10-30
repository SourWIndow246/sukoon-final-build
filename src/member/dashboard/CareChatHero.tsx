import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { MessageCircle } from 'lucide-react-native';

import type { Member } from '../../domain/types';
import { tokens } from '../../theme/tokens';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Text } from '../../ui/Text';

/** The account holder's own page, where a line naming them in the third person would read oddly. */
function isSelf(member: Member): boolean {
  return member.relation.trim().toLowerCase() === 'self';
}

/** The invitation to start a care chat about this person. */
export function CareChatHero({ member }: { member: Member }) {
  const router = useRouter();

  return (
    <Card tone="hero" style={styles.hero}>
      <Text variant="title" accessibilityRole="header">
        Not feeling quite like yourself?
      </Text>
      <Text>
        {isSelf(member) ? 'Sukoon will ask a few simple questions.' : `Let's understand what ${member.name} is feeling.`}
      </Text>
      <Button
        label="Start a care chat"
        variant="hero"
        icon={MessageCircle}
        onPress={() => router.push(`/chat/${encodeURIComponent(member.id)}`)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: { gap: tokens.space[2], padding: tokens.space[4], borderRadius: tokens.radius.lg },
});
