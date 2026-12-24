import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { callEmergency, nearestEmergency } from '../actions/emergency';
import type { Lang } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { CallIcon, HospitalIcon, WarningIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { stopSpeaking } from '../voice/speech';
import { call112, callFailed, emergencyCall, nearestEmergency as nearestLabel, nearestFailed } from './resultCopy';

type RedActionProps = { lang?: Lang };

/** Ring 112, with nothing being read aloud over the call. */
function ring() {
  stopSpeaking();
  return callEmergency();
}

/** What to do by hand when the phone would not. It stays on the page: a message that goes away is not enough here. */
function ByHand({ text, testID }: { text: string; testID: string }) {
  const { c, icon } = useTheme();
  return (
    <View accessibilityLiveRegion="assertive" style={[styles.byHand, { borderColor: c.danger }]} testID={testID}>
      <WarningIcon color={c.text} size={icon.medium} />
      <Text variant="label" style={styles.words}>
        {text}
      </Text>
    </View>
  );
}

/** Try the phone; hold on to whether it refused until the next try. */
function useHandOver(open: () => Promise<boolean>) {
  const [refused, setRefused] = useState(false);
  const go = async () => setRefused(!(await open()));
  return { refused, go: () => void go() };
}

/**
 * Ring 112: the biggest button in the app, and the only one that looks like this. It answers every tap at
 * once, and when the phone cannot open the dialler, the number to dial stays on the page under it.
 */
export function CallButton({ lang = 'English' }: RedActionProps) {
  const { c, icon, largeText } = useTheme();
  const { refused, go } = useHandOver(ring);
  const label = call112(lang);

  return (
    <View style={styles.actions}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={go}
        style={[styles.call, { backgroundColor: c.danger }]}
        testID="red-call"
      >
        <CallIcon color={c.onDanger} size={icon.large} />
        {/* Already big when all text is: a heading on top of that would push the button off a small phone. */}
        <Text variant={largeText ? 'label' : 'title'} style={[styles.callWords, { color: c.onDanger }]}>
          {label}
        </Text>
      </PressableScale>
      {refused ? <ByHand text={callFailed(lang)} testID="call-failed" /> : null}
    </View>
  );
}

/** Look for the nearest emergency department in Maps. */
export function NearestButton({ lang = 'English' }: RedActionProps) {
  const { refused, go } = useHandOver(nearestEmergency);
  return (
    <View style={styles.actions}>
      <Button label={nearestLabel(lang)} variant="secondary" icon={HospitalIcon} onPress={go} testID="red-nearest" />
      {refused ? <ByHand text={nearestFailed(lang)} testID="nearest-failed" /> : null}
    </View>
  );
}

/** A quiet way to 112 for a screen that has gone wrong, where nobody knows how the person is. */
export function EmergencyCall({ lang = 'English' }: RedActionProps) {
  const { refused, go } = useHandOver(ring);
  return (
    <View style={styles.actions}>
      <Button label={emergencyCall(lang)} variant="secondary" icon={CallIcon} onPress={go} testID="emergency-call" />
      {refused ? <ByHand text={callFailed(lang)} testID="call-failed" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: tokens.space[1] },
  call: {
    minHeight: tokens.touch + tokens.space[3],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[2],
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    ...leafCorner('button'),
  },
  callWords: { flexShrink: 1, textAlign: 'center' },
  byHand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingVertical: tokens.space[1],
    paddingHorizontal: tokens.space[2],
    borderWidth: tokens.border.strong,
    ...leafCorner('chip'),
  },
  words: { flex: 1 },
});
