import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { lightLabel } from '../domain/lightWords';
import { timeAgo } from '../domain/timeAgo';
import type { Lang } from '../domain/types';
import { kindSpoken, kindTag, opensChat, opensResult } from '../history/historyCopy';
import { Vine, VINE_COLUMN } from '../history/Vine';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LeafAvatar, LightBadge } from '../ui/art';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { noComplaint } from './homeCopy';
import type { Recent } from './loadHome';

const BADGE = tokens.space[5];
/** Room for the longest word under a lamp, on two lines. */
const HOW_COLUMN = tokens.touch * 2;
/** Narrower than this, the words need the whole row and the lamp goes under them. As in History. */
const ROOM_FOR_LAMP = 360;

const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

type RecentRowProps = Recent & {
  now: Date;
  lang: Lang;
  bend: boolean;
  /** The vine ends at this one. */
  last: boolean;
  onOpen: () => void;
};

/**
 * One of the latest check-ins on the short vine: who, when, what was wrong and how it went. The word says
 * how it went and the lamp is only a second cue. It opens the result, or its own chat when it was never finished.
 */
export function RecentRow({ checkin, member, now, lang, bend, last, onOpen }: RecentRowProps) {
  const { largeText } = useTheme();
  const { width } = useWindowDimensions();
  const under = largeText || width < ROOM_FOR_LAMP;

  const when = capital(timeAgo(new Date(checkin.startedAt), now, lang));
  const complaint = checkin.complaint.trim() || noComplaint(lang);
  const word = lightLabel(checkin.light, lang);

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
        accessibilityLabel={[member.name, word, complaint, when, kindSpoken(checkin.practice, lang)].join(', ')}
        accessibilityHint={checkin.light === null ? opensChat(lang) : opensResult(lang)}
        onPress={onOpen}
        style={largeText ? styles.stacked : styles.row}
        testID="recent-checkin"
      >
        <View style={largeText ? null : styles.face}>
          <LeafAvatar face={member.face} age={member.age} size={tokens.touch} />
        </View>
        <View style={largeText ? null : styles.fill}>
          <View style={styles.who}>
            <Text variant="label" numberOfLines={2}>
              {member.name}
            </Text>
            <Text variant="caption" muted>
              {checkin.practice ? `${when} · ${kindTag(true, lang)}` : when}
            </Text>
          </View>
          <Text numberOfLines={2}>{complaint}</Text>
          {under ? how : null}
        </View>
        {under ? null : how}
      </PressableScale>
    </View>
  );
}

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
  who: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: tokens.space[1] },
  how: { width: HOW_COLUMN, alignItems: 'center', gap: tokens.space[0] },
  howWord: { textAlign: 'center' },
  howUnder: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1], marginTop: tokens.space[1] },
});
