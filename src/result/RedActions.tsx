import { StyleSheet, View } from 'react-native';
import { MapPin, Phone } from 'lucide-react-native';

import { callEmergency, nearestEmergency } from '../actions/emergency';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { CALL_112, CALL_FAILED, NEAREST_EMERGENCY, NEAREST_FAILED } from './resultCopy';

/**
 * The two things to do first on a red result: ring 112, and find the nearest emergency department.
 * If the phone cannot open the dialler or Maps, a short message says what to do by hand.
 */
export function RedActions() {
  const toast = useToast();

  const call = async () => {
    if (!(await callEmergency())) toast.show(CALL_FAILED);
  };
  const nearest = async () => {
    if (!(await nearestEmergency())) toast.show(NEAREST_FAILED);
  };

  return (
    <View style={styles.actions}>
      <Button label={CALL_112} variant="danger" icon={Phone} onPress={() => void call()} testID="red-call" />
      <Button
        label={NEAREST_EMERGENCY}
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
