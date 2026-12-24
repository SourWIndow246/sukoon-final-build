import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDate } from '../domain/dateText';
import { timeAgo } from '../domain/timeAgo';
import type { Lang } from '../domain/types';
import { EmergencyCall } from '../result/RedActions';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Branch } from '../ui/art';
import { Button } from '../ui/Button';
import { Rise } from '../ui/Rise';
import { Text } from '../ui/Text';
import { continueLabel, resumeIsOld, resumeTitle, startAgainLabel, startedAgo } from './chatCopy';

type ResumePromptProps = {
  lang: Lang;
  /** What the unfinished check-in was about, if the person had said yet. */
  complaint: string;
  /** ISO 8601 time the unfinished check-in began. */
  startedAt: string;
  busy: boolean;
  onContinue: () => void;
  onStartFresh: () => void;
};

/** After this long the answers in it may no longer be true. */
const OLD_MS = 2 * 24 * 60 * 60 * 1000;

/** A calm question when an unfinished check-in is waiting: carry on, or begin again. */
export function ResumePrompt({ lang, complaint, startedAt, busy, onContinue, onStartFresh }: ResumePromptProps) {
  const { largeText } = useTheme();
  const { width } = useWindowDimensions();
  // Which of the two was pressed, so the wait shows on that one.
  const [pressed, setPressed] = useState<'continue' | 'fresh' | null>(null);
  const started = new Date(startedAt);
  const now = new Date();
  const old = now.getTime() - started.getTime() >= OLD_MS;
  const about = complaint.split('\n')[0].trim();
  const when = startedAgo(lang, timeAgo(started, now, lang));

  return (
    <ScrollView contentContainerStyle={styles.page} testID="resume-prompt">
      <SafeAreaView edges={['bottom']}>
        {largeText ? null : (
          <View style={styles.branch}>
            <Branch width={width} seed={3} />
          </View>
        )}
        <Rise index={0} style={styles.words}>
          <Text variant="title" accessibilityRole="header">
            {resumeTitle(lang)}
          </Text>
          {about === '' ? null : <Text variant="label">{`“${about}”`}</Text>}
          <Text muted>{old ? `${when} (${formatDate(started, lang)})` : when}</Text>
          {old ? <Text>{resumeIsOld(lang)}</Text> : null}
        </Rise>
        <Rise index={1} style={styles.buttons}>
          <Button
            label={continueLabel(lang)}
            size="large"
            loading={busy && pressed === 'continue'}
            disabled={busy && pressed !== 'continue'}
            onPress={() => {
              setPressed('continue');
              onContinue();
            }}
          />
          <Button
            label={startAgainLabel(lang)}
            variant="secondary"
            loading={busy && pressed === 'fresh'}
            disabled={busy && pressed !== 'fresh'}
            onPress={() => {
              setPressed('fresh');
              onStartFresh();
            }}
          />
        </Rise>
        {/* For someone who cannot wait: there is no text box here to say so in, and the chat left behind
            may be one whose red was never saved. */}
        <View style={styles.emergency}>
          <EmergencyCall lang={lang} />
        </View>
      </SafeAreaView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingTop: tokens.space[2], paddingBottom: tokens.space[4] },
  // From edge to edge, past the page's margins.
  branch: { marginHorizontal: -tokens.space[3], marginBottom: tokens.space[2] },
  words: { gap: tokens.space[1] },
  buttons: { gap: tokens.space[2], marginTop: tokens.space[4] },
  emergency: { marginTop: tokens.space[4] },
});
