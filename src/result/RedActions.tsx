import { StyleSheet, View } from 'react-native';
import { MapPin, Phone } from 'lucide-react-native';

import { callEmergency, nearestEmergency } from '../actions/emergency';
import type { Lang } from '../domain/types';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { call112, callFailed, nearestEmergency as nearestLabel, nearestFailed } from './resultCopy';

/**
 * The two things to do first on a red result: ring 112, and find the nearest emergency department.
 * If the phone cannot open the dialler or Maps, a short message says what to do by hand. The words
 * are in `lang`, the language the chat was in.
 */
export function RedActions({ lang = 'English' }: { lang?: Lang }) {
  const toast = useToast();

  const call = async () => {
    if (!(await callEmergency())) toast.show(callFailed(lang));
  };
  const nearest = async () => {
    if (!(await nearestEmergency())) toast.show(nearestFailed(lang));
  };

  return (
    <View style={styles.actions}>
      <Button label={call112(lang)} variant="danger" icon={Phone} onPress={() => void call()} testID="red-call" />
      <Button
        label={nearestLabel(lang)}
        variant="secondary"
        icon={MapPin}
        onPress={() => void nearest()}
        testID="red-nearest"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: tokens.space[2] },
});
