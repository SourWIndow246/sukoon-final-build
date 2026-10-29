import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';

import type { Checkin } from '../../db/checkins';
import { timeAgo } from '../../domain/timeAgo';
import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { Card } from '../../ui/Card';
import { usePressScale } from '../../ui/motion';
import { Text } from '../../ui/Text';
import { LIGHT_WORDS, UNFINISHED_WORD } from './format';

const DOT = tokens.space[3];
const CHEVRON = tokens.space[4];

/** What the person said was wrong: the first line only, as the row has room for one. */
function firstLine(complaint: string): string {
  return complaint.split('\n')[0].trim();
}

/** The words a screen reader says for a row, in place of the dot and the layout. */
function spoken(word: string, when: string, practice: boolean, complaint: string): string {
  return [word, when, practice ? 'practice check-in' : '', complaint].filter((part) => part !== '').join(', ');
}

function CheckinRow({ checkin }: { checkin: Checkin }) {
  const { c } = useTheme();
  const router = useRouter();
  const finished = checkin.light !== null;
  const press = usePressScale(!finished);

  const word = checkin.light === null ? UNFINISHED_WORD : LIGHT_WORDS[checkin.light];
  // Language follows the Settings choice once Settings is built; until then, English.
  const when = timeAgo(new Date(checkin.startedAt), new Date(), 'English');
  const complaint = firstLine(checkin.complaint);

  // A finished check-in is a lamp colour; one never finished is an empty ring in a quiet colour.
  const dot =
    checkin.light === null
      ? { backgroundColor: 'transparent', borderColor: c.textMuted }
      : { backgroundColor: c[checkin.light], borderColor: c[checkin.light] };

  const content = (
    <>
      <View style={styles.text}>
        <View style={styles.top}>
          {/* The word says how it went; the dot is only a second cue. */}
          <View testID="checkin-dot" style={[styles.dot, dot]} />
          <Text variant="label" style={styles.word}>
            {word}
          </Text>
          <Text variant="caption" muted>
            {checkin.practice ? `${when} · Practice` : when}
          </Text>
        </View>
        {complaint === '' ? null : (
          <Text numberOfLines={1} testID="checkin-complaint">
            {complaint}
          </Text>
        )}
      </View>
      {finished ? <ChevronRight color={c.textMuted} size={CHEVRON} /> : null}
    </>
  );

  if (!finished) {
    return (
      <Card
        accessible
        accessibilityLabel={spoken(word, when, checkin.practice, complaint)}
        style={styles.row}
        testID="checkin-row"
      >
        {content}
      </Card>
    );
  }

  return (
    <Animated.View style={press.style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spoken(word, when, checkin.practice, complaint)}
        accessibilityHint="Opens the result"
        onPress={() => router.push(`/result/${encodeURIComponent(checkin.id)}`)}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[styles.row, styles.pressable, { backgroundColor: c.surface, borderColor: c.line }]}
        testID="checkin-row"
      >
        {content}
      </Pressable>
    </Animated.View>
  );
}

/** The person's latest check-ins, newest first, each opening its result. */
export function CheckinList({ checkins }: { checkins: Checkin[] }) {
  return (
    <View style={styles.section}>
      <Text variant="title" accessibilityRole="header">
        Recent check-ins
      </Text>
      {checkins.length === 0 ? (
        <Card>
          <Text>No check-ins yet.</Text>
        </Card>
      ) : (
        <View style={styles.list}>
          {checkins.map((checkin) => (
            <CheckinRow key={checkin.id} checkin={checkin} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.space[2] },
  list: { gap: tokens.space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  // The same panel as a Card, for a row that can be pressed.
  pressable: {
    minHeight: tokens.touch,
    padding: tokens.space[3],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.md,
  },
  text: { flex: 1, gap: tokens.space[0] },
  top: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  word: { flex: 1 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: tokens.border.strong },
});
