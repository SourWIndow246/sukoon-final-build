import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MessageCircle } from 'lucide-react-native';

import type { Db } from '../../src/db/Db';
import { useDb } from '../../src/db/DbProvider';
import { listCheckins, type Checkin } from '../../src/db/checkins';
import { listMembers } from '../../src/db/members';
import { lightLabel } from '../../src/domain/lightWords';
import { timeAgo } from '../../src/domain/timeAgo';
import type { Member } from '../../src/domain/types';
import { ThemeToggle } from '../../src/home/ThemeToggle';
import { useTheme } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/Card';
import { FaceAvatar } from '../../src/ui/FaceAvatar';
import { Screen } from '../../src/ui/Screen';
import { Text } from '../../src/ui/Text';

const RECENT_COUNT = 3;

type Recent = { checkin: Checkin; member: Member };

/** The newest few check-ins, each with the person it was for. */
async function loadRecent(db: Db): Promise<Recent[]> {
  const [members, checkins] = await Promise.all([listMembers(db), listCheckins(db)]);
  const byId = new Map(members.map((member) => [member.id, member]));
  return checkins
    .slice(0, RECENT_COUNT)
    .flatMap((checkin) => {
      const member = byId.get(checkin.memberId);
      return member ? [{ checkin, member }] : [];
    });
}

const LAMP_SIZE = tokens.space[2];

function RecentRow({ checkin, member }: Recent) {
  const { c, t } = useTheme();
  // Language follows the Settings choice once Settings is built; until then, English.
  const when = timeAgo(new Date(checkin.startedAt), new Date(), 'English');

  return (
    <Card style={styles.row} testID="recent-checkin">
      <FaceAvatar face={member.face} size={tokens.touch} />
      <View style={styles.rowText}>
        <Text variant="label" numberOfLines={1}>
          {member.name}
        </Text>
        <Text muted numberOfLines={1}>
          {checkin.complaint === '' ? 'Check-in' : checkin.complaint}
        </Text>
        <View style={styles.meta}>
          {/* The words say how it went; the lamp is only a second cue. */}
          {checkin.light ? <View style={[styles.lamp, { backgroundColor: c[checkin.light] }]} /> : null}
          <Text variant="caption" style={{ fontFamily: t.family.bold }}>
            {checkin.light ? lightLabel(checkin.light, 'English') : 'In progress'}
          </Text>
          <Text variant="caption" muted>
            {checkin.practice ? `${when} · Practice` : when}
          </Text>
        </View>
      </View>
    </Card>
  );
}

/** Home: a way to start a care chat, and the last few check-ins. */
export default function Home() {
  const { c } = useTheme();
  const db = useDb();
  const router = useRouter();
  const [recent, setRecent] = useState<Recent[] | null>(null);
  const [failed, setFailed] = useState(false);

  // Read again whenever Home comes back into view: check-ins are made on other screens.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadRecent(db).then(
        (next) => {
          if (!live) return;
          setRecent(next);
          setFailed(false);
        },
        () => {
          if (live) setFailed(true);
        },
      );
      return () => {
        live = false;
      };
    }, [db]),
  );

  return (
    <Screen scroll edges={['top', 'left', 'right']}>
      <View style={styles.top}>
        <Text variant="display" style={{ color: c.accent }}>
          sukoon.
        </Text>
        <ThemeToggle />
      </View>

      <Card tone="hero" style={styles.hero}>
        <Text variant="title" accessibilityRole="header">
          Not feeling quite like yourself?
        </Text>
        <Text>Sukoon will ask a few simple questions.</Text>
        <Button
          label="Start a care chat"
          variant="hero"
          icon={MessageCircle}
          onPress={() => router.navigate('/(tabs)/chat')}
        />
      </Card>

      <Text variant="title" accessibilityRole="header" style={styles.heading}>
        Recent check-ins
      </Text>
      {recent === null ? (
        failed ? (
          <Text>Your recent check-ins could not be loaded.</Text>
        ) : null
      ) : recent.length === 0 ? (
        <Card style={styles.none}>
          <Text variant="label">No check-ins yet</Text>
          <Text muted>After a care chat, your check-ins show up here.</Text>
        </Card>
      ) : (
        <View style={styles.list}>
          {recent.map((item) => (
            <RecentRow key={item.checkin.id} {...item} />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: tokens.space[3] },
  hero: { gap: tokens.space[2], padding: tokens.space[4], borderRadius: tokens.radius.lg },
  heading: { marginTop: tokens.space[4], marginBottom: tokens.space[2] },
  list: { gap: tokens.space[2] },
  none: { gap: tokens.space[0] },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  rowText: { flex: 1 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[1] },
  lamp: { width: LAMP_SIZE, height: LAMP_SIZE, borderRadius: LAMP_SIZE / 2 },
});
