import { StyleSheet, View } from 'react-native';

import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { RX_ALLOW, RX_CONSENT_BODY, RX_CONSENT_TITLE, RX_DECLINE } from './rxCopy';

type RxConsentSheetProps = {
  visible: boolean;
  onAllow: () => void;
  onDecline: () => void;
  /** Leaving without answering. Nothing is saved and nothing is sent. */
  onDismiss: () => void;
};

/** The one-time question before a prescription photo is first sent to be read. */
export function RxConsentSheet({ visible, onAllow, onDecline, onDismiss }: RxConsentSheetProps) {
  return (
    <Sheet visible={visible} onClose={onDismiss}>
      <View style={styles.sheet} testID="rx-consent-sheet">
        <Text variant="title" accessibilityRole="header">
          {RX_CONSENT_TITLE}
        </Text>
        <Text>{RX_CONSENT_BODY}</Text>
        <Button label={RX_ALLOW} onPress={onAllow} />
        <Button label={RX_DECLINE} variant="secondary" onPress={onDecline} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
});
