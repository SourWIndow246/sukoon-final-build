import { StyleSheet, View } from 'react-native';

import { aiConsentAllow, aiConsentBody, aiConsentDecline, aiConsentDeclineNote, aiConsentTitle } from '../ai/aiCopy';
import type { Lang } from '../domain/types';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';

type AiConsentSheetProps = {
  visible: boolean;
  /** The app's language: there is no chat yet to have one. */
  lang: Lang;
  onAllow: () => void;
  onDecline: () => void;
  /** Leaving without answering (Close, a pull down, a tap outside, the back button). Nothing is saved. */
  onDismiss: () => void;
  /** Saving the answer. */
  busy?: boolean;
  /** Why the answer was not saved. Shown here, because a toast would sit behind the sheet. */
  error?: string | null;
};

/** One sentence to a line: this is a lot to read at once, and every word of it matters. */
const sentences = (body: string) => body.split(/(?<=[.।])\s+/);

/**
 * The one-time question before the first smart chat: what is sent, to whom, and that it can be
 * changed in Settings. Both answers are the person's to give, and neither is the default.
 */
export function AiConsentSheet({
  visible,
  lang,
  onAllow,
  onDecline,
  onDismiss,
  busy = false,
  error = null,
}: AiConsentSheetProps) {
  return (
    <Sheet visible={visible} onClose={onDismiss} title={aiConsentTitle(lang)} dismissable={!busy}>
      <View style={styles.sheet} testID="ai-consent-sheet">
        {sentences(aiConsentBody(lang)).map((sentence) => (
          <Text key={sentence}>{sentence}</Text>
        ))}
        {error ? (
          <Text variant="label" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button label={aiConsentAllow(lang)} variant="secondary" disabled={busy} onPress={onAllow} />
        <View style={styles.decline}>
          <Button label={aiConsentDecline(lang)} variant="secondary" disabled={busy} onPress={onDecline} />
          <Text variant="caption" muted>
            {aiConsentDeclineNote(lang)}
          </Text>
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
  decline: { gap: tokens.space[0] },
});
