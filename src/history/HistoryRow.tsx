import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';

import { formatDate } from '../domain/dateText';
import { lightLabel } from '../domain/lightWords';
import { timeAgo } from '../domain/timeAgo';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { FaceAvatar } from '../ui/FaceAvatar';
import { usePressScale } from '../ui/motion';
import { Text } from '../ui/Text';
import { historyDoctorLine } from '../result/doctorCopy';
import { AI_WORD, OPENS_CHAT, OPENS_RESULT, PRACTICE_WORD } from './historyCopy';
import type { HistoryItem } from './loadHistory';

const FACE_SIZE = tokens.touch;
const DOT = tokens.space[3];
const CHEVRON = tokens.space[4];
const DELETE_ACTIONS = [{ name: 'delete', label: 'Delete' }];

/**
 * One check-in: who it was for, when, and how it went. The word says how it went and the dot is only
 * a second cue. A finished one opens its result; one never finished opens the chat to carry on.
 */
export function HistoryRow({
  item,
  now,
  onLongPress,
}: {
  item: HistoryItem;
  now: Date;
  /** Asks to delete this check-in. A long press, or the screen reader's "Delete" action. */
  onLongPress: () => void;
}) {
  const { c } = useTheme();
  const router = useRouter();
  const press = usePressScale(false);
  const { checkin, member } = item;

  const started = new Date(checkin.startedAt);
  const date = formatDate(started);
  const ago = timeAgo(started, now, 'English');
  const word = lightLabel(checkin.light, 'English');
  const dateLine = `${date} · ${ago}`;

  // A finished check-in is a lamp colour; one never finished is an empty ring in a quiet colour.
  const dot =
    checkin.light === null
      ? { backgroundColor: 'transparent', borderColor: c.textMuted }
      : { backgroundColor: c[checkin.light], borderColor: c[checkin.light] };

  // In words, in place of the dots between the date and the time that a screen reader would read aloud.
  const spoken = [member.name, word, date, ago, checkin.practice ? 'practice check-in' : 'AI check-in']
    .filter((part) => part !== '')
    .join(', ');

  const open = () =>
    router.push(
      checkin.light === null
        ? `/chat/${encodeURIComponent(member.id)}`
        : `/result/${encodeURIComponent(checkin.id)}`,
    );

  return (
    <Animated.View style={press.style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={checkin.light === null ? OPENS_CHAT : OPENS_RESULT}
        accessibilityActions={DELETE_ACTIONS}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'delete') onLongPress();
        }}
        onPress={open}
        onLongPress={onLongPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[styles.row, { backgroundColor: c.surface, borderColor: c.line }]}
        testID="history-row"
      >
        <FaceAvatar face={member.face} size={FACE_SIZE} />
        <View style={styles.text}>
          <Text variant="label" numberOfLines={1}>
            {member.name}
          </Text>
          <Text variant="caption" muted>
            {`${dateLine} · ${checkin.practice ? PRACTICE_WORD : AI_WORD}`}
          </Text>
          <View style={styles.how}>
            <View testID="history-dot" style={[styles.dot, dot]} />
            <Text variant="label">{word}</Text>
          </View>
          {checkin.doctorFeedback ? (
            <Text variant="caption">{historyDoctorLine(checkin.doctorFeedback.verdict)}</Text>
          ) : null}
        </View>
        <ChevronRight color={c.textMuted} size={CHEVRON} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    padding: tokens.space[3],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.md,
  },
  text: { flex: 1, gap: tokens.space[0] },
  how: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: tokens.border.strong },
});
