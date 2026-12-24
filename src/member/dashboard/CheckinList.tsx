import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import type { Checkin } from '../../db/checkins';
import { lightLabel } from '../../domain/lightWords';
import { timeAgo } from '../../domain/timeAgo';
import type { Lang, Member } from '../../domain/types';
import { kindSpoken, kindTag, noneYet, opensChat, opensResult, opensToRead } from '../../history/historyCopy';
import { Vine, VINE_COLUMN } from '../../history/Vine';
import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { LightBadge } from '../../ui/art';
import { Button } from '../../ui/Button';
import { ForwardIcon, HistoryIcon } from '../../ui/icons';
import { PressableScale } from '../../ui/PressableScale';
import { Text } from '../../ui/Text';
import { useOpenOnce } from '../../ui/useOpenOnce';
import { personCopy } from './personCopy';

const BADGE = tokens.space[5] + tokens.space[1];

/** What the person said was wrong: the first line only, as the row has room for little more. */
const firstLine = (complaint: string) => complaint.split('\n')[0].trim();

type CheckinRowProps = { checkin: Checkin; passedAway: boolean; lang: Lang; bend: boolean; last: boolean };

/** One check-in: its lamp on the vine, the word for it first, then what was wrong and when. */
function CheckinRow({ checkin, passedAway, lang, bend, last }: CheckinRowProps) {
  const { c, icon, largeText } = useTheme();
  const router = useRouter();
  const once = useOpenOnce();
  const { id, light, memberId, practice } = checkin;

  const word = lightLabel(light, lang);
  const when = timeAgo(new Date(checkin.startedAt), new Date(), lang);
  const complaint = firstLine(checkin.complaint);

  const open = () =>
    once(() => {
      // An unfinished one opens its own chat; a finished one is only being looked at again.
      if (light === null) router.push(`/chat/${encodeURIComponent(memberId)}?checkin=${encodeURIComponent(id)}`);
      else router.push(`/result/${encodeURIComponent(id)}?from=history`);
    });

  return (
    <View>
      {largeText ? null : <Vine bend={bend} last={last} />}
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={[word, complaint, when, kindSpoken(practice, lang)].filter((part) => part !== '').join(', ')}
        accessibilityHint={light !== null ? opensResult(lang) : passedAway ? opensToRead(lang) : opensChat(lang)}
        onPress={open}
        style={largeText ? styles.stacked : styles.row}
        testID="checkin-row"
      >
        <View style={largeText ? null : styles.badge}>
          <LightBadge light={light} size={BADGE} />
        </View>
        <View style={largeText ? null : styles.words}>
          <Text variant="label">{word}</Text>
          {complaint === '' ? null : (
            <Text numberOfLines={2} testID="checkin-complaint">
              {complaint}
            </Text>
          )}
          <Text variant="caption" muted>
            {`${when} · ${kindTag(practice, lang)}`}
          </Text>
        </View>
        {largeText ? null : <ForwardIcon color={c.textMuted} size={icon.medium} />}
      </PressableScale>
    </View>
  );
}

type CheckinListProps = {
  checkins: Checkin[];
  member: Pick<Member, 'id' | 'passedAway'>;
  /** There are more than these. */
  more: boolean;
  lang: Lang;
};

/** The person's latest check-ins on the same vine as History, newest first, and the way to the rest. */
export function CheckinList({ checkins, member, more, lang }: CheckinListProps) {
  const router = useRouter();
  const once = useOpenOnce();
  const words = personCopy(lang);

  return (
    <View style={styles.section}>
      <Text variant="title" accessibilityRole="header">
        {words.checkins}
      </Text>
      {checkins.length === 0 ? (
        <Text muted>{noneYet(lang)}</Text>
      ) : (
        <View>
          {checkins.map((checkin, index) => (
            <CheckinRow
              key={checkin.id}
              checkin={checkin}
              passedAway={member.passedAway}
              lang={lang}
              bend={index % 2 === 1}
              last={index === checkins.length - 1}
            />
          ))}
        </View>
      )}
      {more ? (
        <Button
          label={words.allCheckins}
          icon={HistoryIcon}
          variant="secondary"
          // Its own `at` each time, so History moves to this person even if it was left on another.
          onPress={() => once(() => router.push({ pathname: '/(tabs)/history', params: { memberId: member.id, at: String(Date.now()) } }))}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.space[2] },
  row: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingVertical: tokens.space[2],
  },
  stacked: { minHeight: tokens.touch, gap: tokens.space[1], paddingVertical: tokens.space[3] },
  badge: { width: VINE_COLUMN, alignItems: 'center' },
  words: { flex: 1 },
});
