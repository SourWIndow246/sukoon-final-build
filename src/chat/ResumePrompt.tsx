import { StyleSheet } from 'react-native';

import { timeAgo } from '../domain/timeAgo';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Rise } from '../ui/Rise';
import { Text } from '../ui/Text';

type ResumePromptProps = {
  /** What the unfinished check-in was about, if the person had said yet. */
  complaint: string;
  /** ISO 8601 time the unfinished check-in began. */
  startedAt: string;
  busy: boolean;
  onContinue: () => void;
  onStartFresh: () => void;
};

/** A calm question when an unfinished check-in is waiting: carry on, or begin again. */
export function ResumePrompt({ complaint, startedAt, busy, onContinue, onStartFresh }: ResumePromptProps) {
  const when = timeAgo(new Date(startedAt), new Date(), 'English');
  const about = complaint.split('\n')[0].trim();

  return (
    <Rise index={0} testID="resume-prompt">
      <Card style={styles.card}>
        <Text variant="title" accessibilityRole="header">
          Continue your last check-in?
        </Text>
        <Text muted>{`Started ${when}`}</Text>
        {about === '' ? null : <Text>{`“${about}”`}</Text>}
        <Button label="Continue" disabled={busy} onPress={onContinue} />
        <Button label="Start fresh" variant="secondary" disabled={busy} onPress={onStartFresh} />
      </Card>
    </Rise>
  );
}

const styles = StyleSheet.create({
  card: { gap: tokens.space[2], padding: tokens.space[4], borderRadius: tokens.radius.lg },
});
