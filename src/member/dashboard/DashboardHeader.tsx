import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { ageIsKnown } from '../../domain/age';
import { ageText } from '../../domain/dateText';
import type { Lang, Member } from '../../domain/types';
import { aboutLine, linkSentences } from '../../family/facts';
import { treeCopy } from '../../family/treeCopy';
import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { Branch, BRANCH_LINE, LeafAvatar } from '../../ui/art';
import { Text } from '../../ui/Text';
import { fitsBesideFace, nameSize } from './format';
import { personCopy } from './personCopy';

const FACE_SIZE = tokens.touch * 2.5;
/** Their nearest links only; the tree and the form show the rest. */
const LINKS_SHOWN = 2;
/** The page's own margin, which the branch reaches across. */
const GUTTER = tokens.space[3];

type DashboardHeaderProps = { member: Member; members: Member[]; isYou: boolean; lang: Lang };

/**
 * Who the page is about: their leaf on a branch, their whole name however long, how they are related
 * and how old they are. With large text the branch goes and the words get the full width.
 */
export function DashboardHeader({ member, members, isYou, lang }: DashboardHeaderProps) {
  const { largeText } = useTheme();
  const { width } = useWindowDimensions();
  const beside = !largeText && fitsBesideFace(member.name);
  const known = ageIsKnown(member);
  const links = linkSentences(member, members, lang).filter((line) => line !== treeCopy(lang).noLinks);

  return (
    <View>
      <View style={beside ? styles.beside : styles.under}>
        <LeafAvatar face={member.face} age={known ? member.age : undefined} size={FACE_SIZE} ring={isYou ? 'you' : 'none'} />
        <View style={beside ? styles.words : null}>
          <Text variant={nameSize(member.name)} accessibilityRole="header" testID="person-name">
            {member.name}
          </Text>
          <Text>{aboutLine(member, isYou, lang)}</Text>
          {member.passedAway && known ? (
            <Text muted>{personCopy(lang).livedTo(ageText(member.age, lang, member.ageMonths))}</Text>
          ) : null}
          {links.slice(0, LINKS_SHOWN).map((line) => (
            <Text key={line} variant="caption" muted>
              {line}
            </Text>
          ))}
        </View>
      </View>
      {largeText ? null : (
        <View style={styles.branch}>
          <Branch width={width} seed={3} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  beside: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  under: { alignItems: 'flex-start', gap: tokens.space[2] },
  words: { flex: 1, gap: tokens.space[0] / 2 },
  // The leaf sits on the wood, and the wood runs off both edges of the screen.
  branch: { marginHorizontal: -GUTTER, marginTop: -BRANCH_LINE / 2 },
});
