import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { callEmergency, nearestEmergency } from '../actions/emergency';
import type { Lang } from '../domain/types';
import { call112, callFailed, nearestEmergency as nearestLabel, nearestFailed } from '../result/resultCopy';
import { tokens } from '../theme/tokens';
import { Button, type ButtonIcon, type ButtonVariant } from '../ui/Button';
import { CallIcon, HospitalIcon } from '../ui/icons';
import { Text } from '../ui/Text';
import { inAnEmergency } from './chatCopy';

type HandOverProps = {
  label: string;
  icon: ButtonIcon;
  variant: ButtonVariant;
  size?: 'normal' | 'large';
  /** Hands over to another app; false when the phone could not. */
  open: () => Promise<boolean>;
  /** What to do by hand then. It stays under the button, because a toast would go away. */
  failed: string;
  testID: string;
};

function HandOver({ label, icon, variant, size, open, failed, testID }: HandOverProps) {
  const [couldNot, setCouldNot] = useState(false);
  return (
    <View style={styles.group}>
      <Button
        label={label}
        icon={icon}
        variant={variant}
        size={size}
        onPress={() => void open().then((opened) => setCouldNot(!opened))}
        testID={testID}
      />
      {couldNot ? (
        <Text variant="label" accessibilityLiveRegion="assertive" style={styles.failed}>
          {failed}
        </Text>
      ) : null}
    </View>
  );
}

/** Rings 112: the big red button of a red result. It never waits for anything and is never switched off. */
export function Call112({ lang }: { lang: Lang }) {
  return (
    <HandOver
      label={call112(lang)}
      icon={CallIcon}
      variant="danger"
      size="large"
      open={callEmergency}
      failed={callFailed(lang)}
      testID="red-call"
    />
  );
}

/** The quiet way to ring 112 beside a chat that did not open or could not reply. */
export function EmergencyLine({ lang }: { lang: Lang }) {
  return (
    <HandOver
      label={inAnEmergency(lang)}
      icon={CallIcon}
      variant="ghost"
      open={callEmergency}
      failed={callFailed(lang)}
      testID="emergency-line"
    />
  );
}

export function NearestEmergency({ lang }: { lang: Lang }) {
  return (
    <HandOver
      label={nearestLabel(lang)}
      icon={HospitalIcon}
      variant="secondary"
      open={nearestEmergency}
      failed={nearestFailed(lang)}
      testID="red-nearest"
    />
  );
}

const styles = StyleSheet.create({
  group: { gap: tokens.space[1] },
  failed: { textAlign: 'center' },
});
