import { StyleSheet } from 'react-native';

import { AI_CARRY_ON, AI_RESTING } from '../ai/aiCopy';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';
import type { ChatError } from './useCareChat';

type ChatNoticeProps = {
  error: ChatError;
  busy: boolean;
  onRetry: () => void;
  /** At the daily limit, or when the smart chat could not reply: start a practice check-in instead. */
  onCarryOn: () => void;
  /** A smart chat, so the practice chat is there to fall back on when it cannot reply. */
  canCarryOn: boolean;
};

/** A plain line when something went wrong in the chat, never the raw error. */
export function ChatNotice({ error, busy, onRetry, onCarryOn, canCarryOn }: ChatNoticeProps) {
  return (
    <Card tone="raised" style={styles.notice} testID="chat-notice">
      {error === 'save' ? (
        <Text accessibilityLiveRegion="polite">We couldn't save that. Please try again.</Text>
      ) : error === 'limit' ? (
        <>
          <Text accessibilityLiveRegion="polite">{AI_RESTING}</Text>
          <Button label={AI_CARRY_ON} variant="secondary" loading={busy} onPress={onCarryOn} />
        </>
      ) : (
        <>
          <Text accessibilityLiveRegion="polite">Sukoon couldn't reply just now.</Text>
          <Button label="Try again" variant="secondary" loading={busy} onPress={onRetry} />
          {canCarryOn ? <Button label={AI_CARRY_ON} variant="secondary" disabled={busy} onPress={onCarryOn} /> : null}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  notice: { gap: tokens.space[2] },
});
