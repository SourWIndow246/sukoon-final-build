import { StyleSheet, View } from 'react-native';

import {
  AI_CONSENT_ALLOW,
  AI_CONSENT_DECLINE,
  AI_CONSENT_TITLE,
  aiConsentBody,
} from '../ai/aiCopy';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';

type AiConsentSheetProps = {
  visible: boolean;
  /** How the person relates to the account holder, e.g. "Mother": whose details would be sent. */
  relation: string;
  onAllow: () => void;
  onDecline: () => void;
  /** Leaving without answering (a tap outside, the back button). Nothing is saved. */
  onDismiss: () => void;
  /** Saving the answer. */
  busy?: boolean;
  /** Why the answer was not saved. Shown here, because a toast would sit behind the sheet. */
  error?: string | null;
};

/**
 * The one-time question before the first smart chat: what is sent, to whom, and that it can be
 * changed in Settings. Both answers are the person's to give, and neither is the default.
 */
export function AiConsentSheet({
  visible,
  relation,
  onAllow,
  onDecline,
  onDismiss,
  busy = false,
  error = null,
}: AiConsentSheetProps) {
  return (
    <Sheet visible={visible} onClose={onDismiss}>
      <View style={styles.sheet} testID="ai-consent-sheet">
        <Text variant="title" accessibilityRole="header">
          {AI_CONSENT_TITLE}
        </Text>
        <Text>{aiConsentBody(relation)}</Text>
        {error ? <Text accessibilityLiveRegion="polite">{error}</Text> : null}
        <Button label={AI_CONSENT_ALLOW} disabled={busy} onPress={onAllow} />
        <Button label={AI_CONSENT_DECLINE} variant="secondary" disabled={busy} onPress={onDecline} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
});
