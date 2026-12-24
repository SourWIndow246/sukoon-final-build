import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';

import { useDb } from '../../db/DbProvider';
import type { Lang } from '../../domain/types';
import { exportFailed, exportMemberReport } from '../../export/exportMemberReport';
import { useLang } from '../../i18n';
import { tokens } from '../../theme/tokens';
import { Foliage } from '../../ui/art';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { BackIcon, EditIcon, RetryIcon } from '../../ui/icons';
import { Rise } from '../../ui/Rise';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { useToast } from '../../ui/Toast';
import { useOpenOnce } from '../../ui/useOpenOnce';
import { CareChatHero } from './CareChatHero';
import { CheckinList } from './CheckinList';
import { DashboardHeader } from './DashboardHeader';
import { FamilyHistoryBanner } from './FamilyHistoryBanner';
import { HealthGlance, OtherDetails } from './HealthGlance';
import { PrescriptionList } from './PrescriptionList';
import { familyHistoryOf, hasFamilyHistory } from './familyHistory';
import type { FoundDashboard } from './loadDashboard';
import { personCopy } from './personCopy';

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

/** How far down the leaves behind the face reach, in dp. */
const LEAVES = tokens.touch * 5;

/** The way back, there from the first frame: this page has no tab bar. */
export function BackBar({ lang, onBack, onEdit }: { lang: Lang; onBack: () => void; onEdit?: { name: string; press: () => void } }) {
  const words = personCopy(lang);
  return (
    <View style={styles.bar}>
      <Button label={words.back} variant="ghost" icon={BackIcon} onPress={onBack} style={styles.back} testID="dashboard-back" />
      {onEdit === undefined ? null : (
        <Button
          label={words.edit}
          hint={words.editHint(onEdit.name)}
          variant="ghost"
          icon={EditIcon}
          onPress={onEdit.press}
          style={styles.edit}
        />
      )}
    </View>
  );
}

/**
 * One person's page. First who they are and the way to a care chat, then what a doctor asks for first,
 * then what runs in the family, their check-ins, their prescriptions and the rest. The first three come
 * up together as the page opens; everything below is simply there.
 */
export function MemberDashboard({ data, refreshFailed, refreshing, onRetry, onBack }: MemberDashboardProps) {
  const { member, members, isYou, checkins, moreCheckins, prescriptions } = data;
  const db = useDb();
  const lang = useLang();
  const words = personCopy(lang);
  const router = useRouter();
  const once = useOpenOnce();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const history = useMemo(() => familyHistoryOf(member.id, members), [member.id, members]);

  const edit = (step?: 'health') =>
    once(() => router.push({ pathname: '/member/edit', params: { id: member.id, ...(step && { step }) } }));

  const [sharing, setSharing] = useState(false);
  const shareRunning = useRef(false);
  async function share() {
    if (shareRunning.current) return;
    shareRunning.current = true;
    setSharing(true);
    const shared = await exportMemberReport(db, member.id, new Date(), lang);
    shareRunning.current = false;
    setSharing(false);
    if (!shared) toast.show(exportFailed(lang), 'error');
  }

  return (
    <Screen scroll backdrop={<Foliage variant="corner" width={width} height={LEAVES} />}>
      <View style={styles.sections}>
        <View style={styles.top}>
          <BackBar lang={lang} onBack={onBack} onEdit={{ name: member.name, press: () => edit() }} />
          {refreshFailed ? (
            <Card tone="raised" style={styles.notice}>
              <Text accessibilityLiveRegion="polite">{words.stale}</Text>
              <Button label={words.retry} icon={RetryIcon} loading={refreshing} onPress={onRetry} />
            </Card>
          ) : null}
          <Rise index={0} testID="section-header">
            <DashboardHeader member={member} members={members} isYou={isYou} lang={lang} />
          </Rise>
          {member.passedAway ? null : (
            <Rise index={1} testID="section-hero">
              <CareChatHero member={member} isYou={isYou} lang={lang} />
            </Rise>
          )}
        </View>

        <Rise index={2} testID="section-glance">
          <HealthGlance member={member} lang={lang} onAdd={() => edit('health')} onShare={() => void share()} sharing={sharing} />
        </Rise>

        {hasFamilyHistory(history) ? <FamilyHistoryBanner member={member} history={history} lang={lang} /> : null}

        {member.passedAway && checkins.length === 0 ? null : (
          <CheckinList checkins={checkins} memberId={member.id} more={moreCheckins} lang={lang} />
        )}
        <PrescriptionList prescriptions={prescriptions} member={member} lang={lang} />
        <OtherDetails member={member} lang={lang} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: { gap: tokens.space[5] },
  top: { gap: tokens.space[2] },
  bar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  // Their words line up with the page's own margins.
  back: { paddingHorizontal: tokens.space[1], marginLeft: -tokens.space[1] },
  edit: { paddingHorizontal: tokens.space[1], marginRight: -tokens.space[1] },
  notice: { gap: tokens.space[2] },
});
