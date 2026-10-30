import { StyleSheet } from 'react-native';

import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';
import type { ChatError } from './useCareChat';

type ChatNoticeProps = {
  error: ChatError;
  busy: boolean;
  onRetry: () => void;
};

/** A plain line when something went wrong in the chat, never the raw error. */
export function ChatNotice({ error, busy, onRetry }: ChatNoticeProps) {
  return (
    <Card tone="raised" style={styles.notice} testID="chat-notice">
      {error === 'save' ? (
        <Text accessibilityLiveRegion="polite">We couldn't save that. Please try again.</Text>
      ) : (
        <>
          <Text accessibilityLiveRegion="polite">Sukoon couldn't reply just now.</Text>
          <Button label="Try again" variant="secondary" loading={busy} onPress={onRetry} />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  notice: { gap: tokens.space[2] },
});
