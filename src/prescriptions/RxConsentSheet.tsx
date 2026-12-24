import { StyleSheet, View } from 'react-native';

import { useLang } from '../i18n';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { rxConsentBody, rxCopy } from './rxCopy';

type RxConsentSheetProps = {
  visible: boolean;
  onAllow: () => void;
  /** Not this time, or leaving without answering. Nothing is saved and nothing is sent, and it is asked again next time. */
  onDismiss: () => void;
};

/** The one-time question before a prescription photo is first sent to be read. */
export function RxConsentSheet({ visible, onAllow, onDismiss }: RxConsentSheetProps) {
  const lang = useLang();
  const words = rxCopy(lang);
  return (
    <Sheet visible={visible} onClose={onDismiss} title={words.consentTitle}>
      <View style={styles.sheet} testID="rx-consent-sheet">
        <Text>{rxConsentBody(lang)}</Text>
        <Button label={words.allow} onPress={onAllow} />
        <Button label={words.notNow} variant="secondary" onPress={onDismiss} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
});
