import { StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';

import { tokens } from '../../theme/tokens';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Rise } from '../../ui/Rise';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { CareChatHero } from './CareChatHero';
import { CheckinList } from './CheckinList';
import { DashboardHeader } from './DashboardHeader';
import { FamilyHistoryBanner } from './FamilyHistoryBanner';
import { HealthGlance } from './HealthGlance';
import { PrescriptionList } from './PrescriptionList';
import { familyHistoryNotes } from './familyHistory';
import type { FoundDashboard } from './loadDashboard';

type MemberDashboardProps = {
  data: FoundDashboard;
  /** The last refresh failed, so what is shown may be out of date. */
  refreshFailed: boolean;
  /** A refresh is running now. */
  refreshing: boolean;
  onRetry: () => void;
  /** Leave the page: back to the screen underneath. */
  onBack: () => void;
};

/**
 * One person's page, top to bottom: a plain Back (this page has no tab bar), who they are, the invitation to a care chat, family history,
 * health at a glance, records, prescriptions (only when there are some), and recent check-ins. Each block rises in after the one above it.
 */
export function MemberDashboard({ data, refreshFailed, refreshing, onRetry, onBack }: MemberDashboardProps) {
  const { member, familyHistory, checkins, prescriptions } = data;
  const notes = familyHistoryNotes(familyHistory);

  return (
    <Screen scroll>
      <View style={styles.sections}>
        <Button
          label="Back"
          variant="ghost"
          icon={ChevronLeft}
          onPress={onBack}
          style={styles.back}
          testID="dashboard-back"
        />
        {refreshFailed ? (
          <Card tone="raised" style={styles.notice}>
            <Text accessibilityLiveRegion="polite">We couldn't refresh this page.</Text>
            <Button label="Try again" variant="secondary" loading={refreshing} onPress={onRetry} />
          </Card>
        ) : null}

        <Rise index={0} testID="section-header">
          <DashboardHeader member={member} />
        </Rise>

        <Rise index={1} testID="section-hero">
          <CareChatHero member={member} />
        </Rise>

        {notes.length === 0 ? null : (
          <Rise index={2} testID="section-family-history" style={styles.banners}>
            {notes.map((note) => (
              <FamilyHistoryBanner key={note} note={note} />
            ))}
          </Rise>
        )}

        <Rise index={3} testID="section-glance">
          <HealthGlance member={member} />
        </Rise>

        <Rise index={4} testID="section-records" style={styles.records}>
          <Text variant="title" accessibilityRole="header">
            Medical records
          </Text>
          {/* Scanning and storing documents is a later stage; the place is held for it. */}
          <Card>
            <Text>Scanned reports and documents arrive in the next update.</Text>
          </Card>
        </Rise>

        {prescriptions.length === 0 ? null : (
          <Rise index={5} testID="section-prescriptions">
            <PrescriptionList prescriptions={prescriptions} />
          </Rise>
        )}

        <Rise index={prescriptions.length === 0 ? 5 : 6} testID="section-checkins">
          <CheckinList checkins={checkins} />
        </Rise>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: { gap: tokens.space[4] },
  back: { alignSelf: 'flex-start' },
  notice: { gap: tokens.space[2] },
  banners: { gap: tokens.space[2] },
  records: { gap: tokens.space[2] },
});
