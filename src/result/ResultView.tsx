import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stethoscope } from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { DISCLAIMER } from '../auth/consent';
import type { DoctorFeedback, DoctorVerdict } from '../db/checkins';
import { weatherLine } from '../domain/careCopy';
import { lightHeadline } from '../domain/lightWords';
import type { Member, TriageSuggestion } from '../domain/types';
import { tokens } from '../theme/tokens';
import type { Weather } from '../weather/weather';
import { Button } from '../ui/Button';
import { Meter } from '../ui/Meter';
import { Rise } from '../ui/Rise';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { TrafficLight } from '../ui/TrafficLight';
import { RedActions } from './RedActions';
import { ResultCards } from './ResultCards';
import { ResultHeader } from './ResultHeader';
import { DoctorFeedbackSheet } from './DoctorFeedbackSheet';
import { ASK_DOCTOR, DOCTOR_SAVE_FAILED, doctorSaid } from './doctorCopy';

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
  /** What the doctor said, once the person has said. */
  doctorFeedback?: DoctorFeedback | null;
  /** Save what the doctor said; it rejects when it could not be saved. */
  onSaveFeedback?: (feedback: { verdict: DoctorVerdict; note: string }) => Promise<void>;
  onBack: () => void;
};

/**
 * A finished check-in's result: whose it is, the lamp, the meter, what to do and why. The lamp
 * glows first, then the needle sweeps to its zone, then the cards rise in. On red, Call 112 and the
 * nearest emergency department sit right under the meter and arrive with the lamp, so nobody waits
 * on an animation to ring for help.
 */
export function ResultView({
  member,
  suggestion,
  practice,
  weather,
  doctorFeedback = null,
  onSaveFeedback,
  onBack,
}: ResultViewProps) {
  const router = useRouter();
  const { light } = suggestion;

  const exportForDoctor = () => router.push(`/(tabs)/history?memberId=${encodeURIComponent(member.id)}`);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function saveFeedback(feedback: { verdict: DoctorVerdict; note: string }) {
    if (!onSaveFeedback) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSaveFeedback(feedback);
      setAsking(false);
    } catch {
      setSaveError(DOCTOR_SAVE_FAILED);
    } finally {
      setSaving(false);
    }
  }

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
        {onSaveFeedback ? (
          <Button
            icon={Stethoscope}
            label={doctorFeedback ? doctorSaid(doctorFeedback.verdict) : ASK_DOCTOR}
            variant="secondary"
            onPress={() => setAsking(true)}
          />
        ) : null}
        <Text variant="caption" style={styles.disclaimer} testID="result-disclaimer">
          {DISCLAIMER}
        </Text>
      </View>
      <DoctorFeedbackSheet
        visible={asking}
        current={doctorFeedback}
        busy={saving}
        error={saveError}
        onSave={(feedback) => void saveFeedback(feedback)}
        onClose={() => setAsking(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: tokens.space[3] },
  meter: { alignItems: 'center' },
  disclaimer: { textAlign: 'center' },
});
