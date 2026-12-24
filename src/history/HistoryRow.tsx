import { memo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { formatDate, formatTime } from '../domain/dateText';
import { lightLabel } from '../domain/lightWords';
import { timeAgo } from '../domain/timeAgo';
import type { Lang } from '../domain/types';
import { historyDoctorLine } from '../result/doctorCopy';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LeafAvatar, LightBadge } from '../ui/art';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { Vine, VINE_COLUMN } from './Vine';
import { deleteAction, kindSpoken, kindTag, opensChat, opensResult, opensToRead } from './historyCopy';
import type { HistoryItem } from './loadHistory';

const BADGE = tokens.space[5];
/** Room for the longest word under a lamp, on two lines. */
const HOW_COLUMN = tokens.touch * 2;
/** Narrower than this, the words need the whole row and the lamp goes under them. */
const ROOM_FOR_LAMP = 360;

type HistoryRowProps = {
  item: HistoryItem;
  /** When the list was read. */
  now: Date;
  lang: Lang;
  bend?: boolean;
  last?: boolean;
  onOpen: (item: HistoryItem) => void;
  /** Asks to delete this check-in. A long press, or the screen reader's "Delete" action. */
  onDelete: (id: string) => void;
};

/**
 * One check-in on the vine: who it was for, what was wrong and how it went. The word says how it went and
 * the lamp is only a second cue. A finished one opens its result; one never finished opens its own chat, to
 * go on with, or only to read when the person has died.
 */
export const HistoryRow = memo(function HistoryRow({ item, now, lang, bend, last, onOpen, onDelete }: HistoryRowProps) {
  const { largeText } = useTheme();
  const { width } = useWindowDimensions();
  const { checkin, member } = item;

  const started = new Date(checkin.startedAt);
  const word = lightLabel(checkin.light, lang);
  const complaint = checkin.complaint.trim();
  const doctor = checkin.doctorFeedback === null ? '' : historyDoctorLine(checkin.doctorFeedback.verdict, lang);
  const under = largeText || width < ROOM_FOR_LAMP;

  const spoken = [
    member.name,
    word,
    complaint,
    formatDate(started, lang),
    formatTime(started),
    timeAgo(started, now, lang),
    kindSpoken(checkin.practice, lang),
    doctor,
  ]
    .filter((part) => part !== '')
    .join(', ');

  const how = (
    <View style={under ? styles.howUnder : styles.how}>
      <LightBadge light={checkin.light} size={BADGE} />
      <Text variant={under ? 'label' : 'caption'} style={under ? styles.fill : styles.howWord}>
        {word}
      </Text>
    </View>
  );

  return (
    <View>
      {largeText ? null : <Vine bend={bend} last={last} />}
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={checkin.light !== null ? opensResult(lang) : member.passedAway ? opensToRead(lang) : opensChat(lang)}
        accessibilityActions={[{ name: 'delete', label: deleteAction(lang) }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'delete') onDelete(checkin.id);
        }}
        onPress={() => onOpen(item)}
        onLongPress={() => onDelete(checkin.id)}
        style={largeText ? styles.stacked : styles.row}
        testID="history-row"
      >
        <View style={largeText ? null : styles.face}>
          <LeafAvatar face={member.face} age={member.age} size={tokens.touch} />
        </View>
        <View style={largeText ? null : styles.fill}>
          <Text variant="label">{member.name}</Text>
          {complaint === '' ? null : <Text numberOfLines={2}>{complaint}</Text>}
          <Text variant="caption" muted>
            {`${formatTime(started)} · ${kindTag(checkin.practice, lang)}`}
          </Text>
          {doctor === '' ? null : <Text variant="caption">{doctor}</Text>}
          {under ? how : null}
        </View>
        {under ? null : how}
      </PressableScale>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingVertical: tokens.space[2],
  },
  stacked: { minHeight: tokens.touch, gap: tokens.space[1], paddingVertical: tokens.space[3] },
  face: { width: VINE_COLUMN, alignItems: 'center' },
  fill: { flex: 1 },
  how: { width: HOW_COLUMN, alignItems: 'center', gap: tokens.space[0] },
  howWord: { textAlign: 'center' },
  howUnder: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1], marginTop: tokens.space[1] },
});
