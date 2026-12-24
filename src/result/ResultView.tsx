import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import type { DoctorFeedback, DoctorVerdict } from '../db/checkins';
import { lightHeadline } from '../domain/lightWords';
import type { Lang, Member, TriageSuggestion } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Foliage, LanternRow } from '../ui/art';
import { Button } from '../ui/Button';
import { DoctorIcon, DoctorPageIcon, TrashIcon, WeatherIcon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import type { Weather } from '../weather/weather';
import { DoctorFeedbackSheet } from './DoctorFeedbackSheet';
import { CallButton, NearestButton } from './RedActions';
import { DoNow, ReadAfter } from './ResultCards';
import { ResultHeader, ResultSource, ResultWho } from './ResultHeader';
import { engineHeading, weatherThen, whenLine } from './aboutCopy';
import { askDoctor, doctorSaid, doctorSaveFailed } from './doctorCopy';
import { deleteThisCheckin, shareWithDoctor, shareWithDoctorHint } from './resultCopy';
import { resultSections } from './resultSections';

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
  /** What was wrong, in the person's words, and when the check-in began. */
  complaint?: string;
  startedAt?: string;
  now?: Date;
  /** The result has just come, so its lantern drops and lights. Never when it is only looked at again. */
  fresh?: boolean;
  /** The weather the check-in was made in, when there was any. */
  weather?: Weather | null;
  /** What the doctor said, once the person has said. */
  doctorFeedback?: DoctorFeedback | null;
  /** Save what the doctor said; it rejects when it could not be saved. */
  onSaveFeedback?: (feedback: { verdict: DoctorVerdict; note: string }) => Promise<void>;
  /** Make the doctor's PDF and open the phone's share sheet. */
  onShare?: () => Promise<void>;
  /** Ask whether to delete this check-in. */
  onDelete?: () => void;
  onBack: () => void;
};

/** How far down the leaves behind the header reach, in dp. */
const LEAVES = tokens.touch * 3;

/**
 * A finished check-in's result: the lantern that is lit, one plain headline, what to do, and only then
 * why. Nothing here waits for motion: every word is there from the first frame, and the lantern is the
 * only thing that moves.
 *
 * On red there are no leaves, and Call 112 is the first thing on the page, in a bar that never scrolls away
 * at any text size. The nearest emergency department follows the headline.
 */
export function ResultView({
  member,
  suggestion,
  lang = 'English',
  practice,
  complaint = '',
  startedAt,
  now = new Date(),
  fresh = false,
  weather,
  doctorFeedback = null,
  onSaveFeedback,
  onShare,
  onDelete,
  onBack,
}: ResultViewProps) {
  const { c, icon, largeText } = useTheme();
  const { width } = useWindowDimensions();
  const { light } = suggestion;
  const red = light === 'red';
  const headline = lightHeadline(light, lang);
  const heading = engineHeading(suggestion, lang);
  const sections = resultSections(suggestion, lang);
  const centred = largeText ? null : styles.centred;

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

  const [sharing, setSharing] = useState(false);
  const shareRunning = useRef(false);
  async function share() {
    if (!onShare || shareRunning.current) return;
    shareRunning.current = true;
    setSharing(true);
    try {
      await onShare();
    } finally {
      shareRunning.current = false;
      setSharing(false);
    }
  }

  const source = <ResultSource practice={practice || suggestion.practice} lang={lang} />;

  return (
    <Screen backdrop={red ? undefined : <Foliage variant="quiet" width={width} height={LEAVES} />}>
      {red ? (
        // It scrolls inside itself only if the largest text on the smallest phone makes it taller than its share.
        <ScrollView style={styles.barHolder} contentContainerStyle={styles.bar} testID="result-red-bar">
          <ResultHeader member={member} lang={lang} onBack={onBack} backOnly={largeText} />
          <CallButton lang={lang} />
        </ScrollView>
      ) : null}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.page} testID="result-page">
        {red ? null : <ResultHeader member={member} lang={lang} onBack={onBack} />}
        {red && largeText ? <ResultWho member={member} lang={lang} /> : null}
        <LanternRow light={light} lang={lang} label={headline} announce play={fresh} />

        <View style={styles.headline}>
          <Text variant={light === 'green' ? 'title' : 'display'} accessibilityRole="header" style={centred} testID="result-headline">
            {headline}
          </Text>
          {heading === null ? null : (
            <Text style={centred} testID="result-heading">
              {heading}
            </Text>
          )}
          {red ? <NearestButton lang={lang} /> : null}
          {complaint.trim() === '' ? null : (
            <Text muted numberOfLines={3} style={centred} testID="result-complaint">
              {`“${complaint.trim()}”`}
            </Text>
          )}
          {startedAt === undefined ? null : (
            <Text variant="caption" muted style={centred} testID="result-when">
              {whenLine(startedAt, now, lang)}
            </Text>
          )}
        </View>

        {/* On red the steps come before the small print about where the result came from. */}
        {red ? null : source}
        <DoNow sections={sections} />
        {red ? source : null}
        <ReadAfter sections={sections} />

        {weather ? (
          <View style={styles.weather}>
            <WeatherIcon color={c.textMuted} size={icon.small} />
            <Text variant="caption" muted style={styles.fill} testID="result-weather">
              {weatherThen(weather, lang)}
            </Text>
          </View>
        ) : null}

        <View style={styles.after}>
          {onShare ? (
            <>
              <Button
                // Call 112 stays the only filled button on red.
                variant={red ? 'secondary' : 'primary'}
                size="large"
                icon={DoctorPageIcon}
                label={shareWithDoctor(lang)}
                loading={sharing}
                onPress={() => void share()}
                testID="result-share"
              />
              <Text variant="caption" muted style={centred}>
                {shareWithDoctorHint(lang)}
              </Text>
            </>
          ) : null}
          {onSaveFeedback ? (
            <Button
              icon={DoctorIcon}
              label={doctorFeedback ? doctorSaid(doctorFeedback.verdict, lang) : askDoctor(lang)}
              variant="secondary"
              onPress={() => {
                // A failure from before is not about this try.
                setSaveError(null);
                setAsking(true);
              }}
            />
          ) : null}
        </View>
        {onDelete ? (
          <Button
            icon={TrashIcon}
            label={deleteThisCheckin(lang)}
            variant="ghost"
            onPress={onDelete}
            style={styles.remove}
            testID="result-delete"
          />
        ) : null}
      </ScrollView>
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
  barHolder: { flexGrow: 0, flexShrink: 0, maxHeight: '75%' },
  bar: { gap: tokens.space[1], paddingBottom: tokens.space[2] },
  // Out to the edges of the screen, so the branch and the light of the lantern are not cut off.
  scroll: { flex: 1, marginHorizontal: -tokens.space[3] },
  page: { gap: tokens.space[3], paddingHorizontal: tokens.space[3], paddingBottom: tokens.space[5] },
  headline: { gap: tokens.space[1] },
  centred: { textAlign: 'center' },
  weather: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  fill: { flex: 1 },
  after: { gap: tokens.space[2] },
  // Far from the buttons people come here for.
  remove: { alignSelf: 'center', marginTop: tokens.space[4] },
});
