import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { addSomeone, startsAChat } from '../chat/chatCopy';
import type { Lang, Member } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Branch, BRANCH_HEIGHT, LeafAvatar, leafHeight } from '../ui/art';
import { LEAF } from '../ui/art/shapes';
import { AddPersonIcon, FamilyIcon, type SukoonIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Rise } from '../ui/Rise';
import { Text } from '../ui/Text';
import { add, allOfThem, everyoneInFamily, showsEveryone } from './homeCopy';
import { onBranch, placesOnBranch } from './loadHome';

const BIGGEST = tokens.touch + tokens.space[3];
const APART = tokens.space[0];
/** How much of the branch the feet of the leaves cover, so they seem to grow from it. */
const ON_WOOD = BRANCH_HEIGHT * 0.6;
/** The same canvas as LeafAvatar's, so an empty leaf stands exactly like one with a face. */
const VIEW_BOX = '-2 -6 104 112';
const EDGE = 3;

/** A leaf with a picture on it in place of a face. */
function SignLeaf({ size, icon: Icon }: { size: number; icon: SukoonIcon }) {
  const { c, icon } = useTheme();
  return (
    <View style={[styles.sign, { width: size, height: leafHeight(size) }]}>
      <Svg width={size} height={leafHeight(size)} viewBox={VIEW_BOX} style={StyleSheet.absoluteFill}>
        <Path d={LEAF} fill={c.raised} stroke={c.outline} strokeWidth={EDGE} />
      </Svg>
      <View style={styles.signPicture}>
        <Icon color={c.text} size={icon.large} />
      </View>
    </View>
  );
}

type FamilyBranchProps = {
  people: Member[];
  /** The people of the latest check-ins, who keep a place on the branch in a big family. */
  recentIds: string[];
  lang: Lang;
  onOpen: (member: Member) => void;
  onEveryone: () => void;
  onAdd: () => void;
};

/** The family as leaves on one branch, from edge to edge. One tap on a face starts a care chat about them. */
export function FamilyBranch({ people, recentIds, lang, onOpen, onEveryone, onAdd }: FamilyBranchProps) {
  const { width } = useWindowDimensions();
  const { fontScale } = useTheme();
  const room = width - 2 * tokens.space[3];
  const places = placesOnBranch(room, people, fontScale);
  const { members, last } = onBranch(people, recentIds, places);
  const place = room / places;
  const size = Math.min(BIGGEST, place - APART);

  return (
    <View style={styles.row} testID="home-branch">
      <View style={[styles.wood, { top: leafHeight(size) - ON_WOOD }]}>
        <Branch width={width} seed={4} />
      </View>
      {members.map((member, index) => (
        <Rise key={member.id} index={index}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={member.name}
            accessibilityHint={startsAChat(lang)}
            onPress={() => onOpen(member)}
            style={[styles.person, { width: place }]}
            testID={`home-face-${member.id}`}
          >
            <LeafAvatar face={member.face} age={member.age} size={size} />
            <Text variant="label" numberOfLines={2} style={styles.word}>
              {member.name}
            </Text>
          </PressableScale>
        </Rise>
      ))}
      {last === null ? null : (
        <Rise index={members.length}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={last === 'everyone' ? everyoneInFamily(people.length, lang) : addSomeone(lang)}
            accessibilityHint={last === 'everyone' ? showsEveryone(lang) : undefined}
            onPress={last === 'everyone' ? onEveryone : onAdd}
            style={[styles.person, { width: place }]}
            testID={`home-${last}`}
          >
            <SignLeaf size={size} icon={last === 'everyone' ? FamilyIcon : AddPersonIcon} />
            <Text variant="label" style={styles.word}>
              {last === 'everyone' ? allOfThem(people.length, lang) : add(lang)}
            </Text>
          </PressableScale>
        </Rise>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  wood: { position: 'absolute', left: -tokens.space[3] },
  person: { alignItems: 'center' },
  // Under the wood, not on it.
  word: { textAlign: 'center', paddingTop: tokens.space[3], paddingHorizontal: tokens.space[0] / 2 },
  sign: { alignItems: 'center', justifyContent: 'center' },
  // The middle of a leaf is a little below the middle of its box.
  signPicture: { paddingTop: tokens.space[1] },
});
