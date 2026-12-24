import { StyleSheet } from 'react-native';

import { aiCarryOn, aiResting } from '../ai/aiCopy';
import type { Lang } from '../domain/types';
import { EmergencyCall } from '../result/RedActions';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { PracticeIcon, RetryIcon } from '../ui/icons';
import { Text } from '../ui/Text';
import { couldNotReply, couldNotSave, couldNotUndo, tryAgain } from './chatCopy';
import type { ChatError } from './useCareChat';

type ChatNoticeProps = {
  error: ChatError;
  lang: Lang;
  busy: boolean;
  onRetry: () => void;
  /** At the daily limit, or when the smart chat could not reply: start a practice check-in instead. */
  onCarryOn: () => void;
  /** A smart chat, so the practice chat is there to fall back on when it cannot reply. */
  canCarryOn: boolean;
};

/**
 * What went wrong in plain words, never the raw error, and every way on: try again, the practice chat,
 * and 112 for someone who cannot wait.
 */
export function ChatNotice({ error, lang, busy, onRetry, onCarryOn, canCarryOn }: ChatNoticeProps) {
  const words = {
    save: couldNotSave(lang),
    undo: couldNotUndo(lang),
    limit: aiResting(lang),
    reply: couldNotReply(lang, canCarryOn),
  }[error];

  return (
    <Card style={styles.notice} testID="chat-notice">
      <Text accessibilityLiveRegion="polite">{words}</Text>
      {error === 'reply' ? (
        <Button label={tryAgain(lang)} icon={RetryIcon} loading={busy} onPress={onRetry} />
      ) : null}
      {error === 'limit' || (error === 'reply' && canCarryOn) ? (
        <Button
          label={aiCarryOn(lang)}
          icon={PracticeIcon}
          variant={error === 'limit' ? 'primary' : 'secondary'}
          disabled={busy}
          onPress={onCarryOn}
        />
      ) : null}
      <EmergencyCall lang={lang} />
    </Card>
  );
}

const styles = StyleSheet.create({
  notice: { gap: tokens.space[2] },
});
