import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ageText } from '../domain/dateText';
import type { Lang, Member } from '../domain/types';
import { conditionLabel, useLang } from '../i18n';
import { tokens } from '../theme/tokens';
import { Branch, BRANCH_HEIGHT, LeafAvatar, leafHeight } from '../ui/art';
import { useRiseIn } from '../ui/motion';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { startsAChat } from './chatCopy';

/** The face is what a person looks for, so it is the biggest thing on the page. */
const FACE_SIZE = tokens.touch * 2 + tokens.space[1];
const FACE_HEIGHT = leafHeight(FACE_SIZE);
/** The branch runs behind the foot of the leaves, so they seem to grow from it. */
const BRANCH_TOP = FACE_HEIGHT - BRANCH_HEIGHT * 0.6;
/** One person needs about this much width for a name. */
const PLACE = tokens.touch * 3;

/** How many sit side by side on a branch this wide: two on any phone, more on a tablet. */
export function perBranch(width: number): number {
  return Math.max(2, Math.floor((width - tokens.space[3] * 2) / PLACE));
}

function Person({ member, index, lang, onPress }: { member: Member; index: number; lang: Lang; onPress: () => void }) {
  const rise = useRiseIn(index);
  const [condition] = member.conditions;
  const facts = [ageText(member.age, lang, member.ageMonths)];
  if (condition !== undefined) facts.push(conditionLabel(condition, lang));

  return (
    <Animated.View style={[styles.place, rise]} testID={`face-${member.id}`}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={[member.name, ...facts].join(', ')}
        accessibilityHint={startsAChat(lang)}
        onPress={onPress}
        style={styles.person}
      >
        <LeafAvatar face={member.face} age={member.age} size={FACE_SIZE} />
        <View style={styles.words}>
          <Text variant="label" numberOfLines={2} style={styles.centred}>
            {member.name}
          </Text>
          <Text variant="caption" muted style={styles.centred}>
            {facts.join(' · ')}
          </Text>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

type FaceBranchProps = {
  members: Member[];
  /** How many places the branch has; the empty ones keep the rest in line. */
  places: number;
  /** The first person's position in the whole family. */
  from: number;
  onOpen: (member: Member) => void;
};

/** A branch from one side of the screen to the other, with some of the family on it as its leaves. */
export function FaceBranch({ members, places, from, onOpen }: FaceBranchProps) {
  const { width } = useWindowDimensions();
  const lang = useLang();

  return (
    <View style={styles.row}>
      <View style={styles.branch}>
        <Branch width={width} seed={from + 1} />
      </View>
      {members.map((member, index) => (
        <Person key={member.id} member={member} index={from + index} lang={lang} onPress={() => onOpen(member)} />
      ))}
      {Array.from({ length: places - members.length }, (_, index) => (
        <View key={index} style={styles.place} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: tokens.space[2] },
  // From edge to edge, past the page's margins.
  branch: { position: 'absolute', top: BRANCH_TOP, left: -tokens.space[3] },
  place: { flex: 1 },
  person: { alignItems: 'center' },
  words: { alignSelf: 'stretch', paddingTop: tokens.space[3] },
  centred: { textAlign: 'center' },
});
