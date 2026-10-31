import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { DISCLAIMER } from '../auth/consent';
import { weatherLine } from '../domain/careCopy';
import { lightHeadline } from '../domain/lightWords';
import type { Member, TriageSuggestion } from '../domain/types';
import { tokens } from '../theme/tokens';
import type { Weather } from '../weather/weather';
import { Meter } from '../ui/Meter';
import { Rise } from '../ui/Rise';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { TrafficLight } from '../ui/TrafficLight';
import { RedActions } from './RedActions';
import { ResultCards } from './ResultCards';
import { ResultHeader } from './ResultHeader';

// The order of events, in ms from the moment the result opens. The lamp glows in as soon as the
// screen opens and takes `motion.slow` to do it; the needle then sweeps for `motion.meter`; the
// cards rise once it has come to rest. With reduce motion all of it is immediate.
const NEEDLE_STARTS_MS = tokens.motion.slow;
const CARDS_START_MS = NEEDLE_STARTS_MS + tokens.motion.meter;

type ResultViewProps = {
  member: Member;
  suggestion: TriageSuggestion;
  /** The check-in was a practice conversation. The engine's own flag counts too. */
  practice: boolean;
  /** The weather the check-in was made in, when there was any. */
  weather?: Weather | null;
  onBack: () => void;
};

/**
 * A finished check-in's result: whose it is, the lamp, the meter, what to do and why. The lamp
 * glows first, then the needle sweeps to its zone, then the cards rise in. On red, Call 112 and the
 * nearest emergency department sit right under the meter and arrive with the lamp, so nobody waits
 * on an animation to ring for help.
 */
export function ResultView({ member, suggestion, practice, weather, onBack }: ResultViewProps) {
  const router = useRouter();
  const { light } = suggestion;

  const exportForDoctor = () => router.push(`/(tabs)/history?memberId=${encodeURIComponent(member.id)}`);

  return (
    <Screen scroll>
      <View style={styles.page}>
        <ResultHeader member={member} practice={practice || suggestion.practice} onBack={onBack} />
        {weather ? (
          <Text variant="caption" testID="result-weather">
            {weatherLine(weather, 'English')}
          </Text>
        ) : null}
        {/* The light's change is announced by the box itself; the meter says it only when read. */}
        <TrafficLight light={light} label={lightHeadline(light, 'English')} sub="" />
        <View style={styles.meter}>
          <Meter light={light} delayMs={NEEDLE_STARTS_MS} />
        </View>
        {light === 'red' ? (
          <Rise index={0} testID="result-red-actions">
            <RedActions />
          </Rise>
        ) : null}
        <ResultCards suggestion={suggestion} afterMs={CARDS_START_MS} onExport={exportForDoctor} />
        <Text variant="caption" style={styles.disclaimer} testID="result-disclaimer">
          {DISCLAIMER}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: tokens.space[3] },
  meter: { alignItems: 'center' },
  disclaimer: { textAlign: 'center' },
});
