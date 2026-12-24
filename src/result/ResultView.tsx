import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stethoscope } from 'lucide-react-native';
import { useRouter } from 'expo-router';

import type { DoctorFeedback, DoctorVerdict } from '../db/checkins';
import { weatherLine } from '../domain/careCopy';
import { lightHeadline } from '../domain/lightWords';
import type { Lang, Member, TriageSuggestion } from '../domain/types';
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
import { askDoctor, doctorSaid, doctorSaveFailed } from './doctorCopy';

type ResultViewProps = {
  member: Member;
  suggestion: TriageSuggestion;
  /**
   * The language the chat was in. The screen's own words follow it, as the engine's already do, so the
   * result reads in one language.
   */
  lang?: Lang;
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
 * A finished check-in's result: whose it is, the lanterns, what to do and why. Nothing waits for an
 * animation: the words rise in with the light. On red, Call 112 and the nearest emergency department sit
 * right under the lanterns.
 */
export function ResultView({
  member,
  suggestion,
  lang = 'English',
  practice,
  weather,
  doctorFeedback = null,
  onSaveFeedback,
  onBack,
}: ResultViewProps) {
  const router = useRouter();
  const { light } = suggestion;

  // `at` makes each tap a new link: the router ignores a link to an open tab with nothing new in it.
  const exportForDoctor = () =>
    router.push(`/(tabs)/history?memberId=${encodeURIComponent(member.id)}&at=${Date.now()}`);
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
      setSaveError(doctorSaveFailed(lang));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen scroll>
      <View style={styles.page}>
        <ResultHeader member={member} practice={practice || suggestion.practice} lang={lang} onBack={onBack} />
        {weather ? (
          <Text variant="caption" testID="result-weather">
            {weatherLine(weather, lang)}
          </Text>
        ) : null}
        {/* The light's change is announced by the box itself; the meter says it only when read. */}
        <TrafficLight light={light} label={lightHeadline(light, lang)} sub="" />
        <View style={styles.meter}>
          <Meter light={light} lang={lang} />
        </View>
        {light === 'red' ? (
          <Rise index={0} testID="result-red-actions">
            <RedActions lang={lang} />
          </Rise>
        ) : null}
        <ResultCards suggestion={suggestion} lang={lang} onExport={exportForDoctor} />
        {onSaveFeedback ? (
          <Button
            icon={Stethoscope}
            label={doctorFeedback ? doctorSaid(doctorFeedback.verdict, lang) : askDoctor(lang)}
            variant="secondary"
            onPress={() => setAsking(true)}
          />
        ) : null}
      </View>
      <DoctorFeedbackSheet
        visible={asking}
        current={doctorFeedback}
        busy={saving}
        error={saveError}
        lang={lang}
        onSave={(feedback) => void saveFeedback(feedback)}
        onClose={() => setAsking(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: tokens.space[3] },
  meter: { alignItems: 'center' },
});
