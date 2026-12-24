import { memo, useMemo, type ReactElement } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';

import type { Lang, Member } from '../domain/types';
import { conditionLabel } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { LeafAvatar, type LeafRing } from '../ui/art/LeafAvatar';
import { ForwardIcon, KinIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { aboutLine, healthSentences, listSections, sentencesFor, type Traced } from './facts';
import type { TreeCopy } from './treeCopy';

type TreeListProps = {
  members: Member[];
  selfId: string | null;
  traced: Traced | null;
  lang: Lang;
  words: TreeCopy;
  onPerson: (id: string) => void;
  /** The heading of the page, the switch and the conditions: they scroll with the list. */
  header: ReactElement;
  /** Room under the last row. */
  foot: number;
};

/** The same family in words: a heading for each generation, and for each person who they belong to. */
export function TreeList({ members, selfId, traced, lang, words, onPerson, header, foot }: TreeListProps) {
  const { c } = useTheme();
  const sections = useMemo(() => listSections(members, selfId, lang), [members, selfId, lang]);
  const lines = useMemo(() => {
    const links = sentencesFor(members, lang);
    return new Map(members.map((m) => [m.id, [...links(m), ...healthSentences(m, lang)].join('\n')]));
  }, [members, lang]);

  return (
    <SectionList
      sections={sections}
      keyExtractor={(member) => member.id}
      ListHeaderComponent={header}
      contentContainerStyle={{ paddingBottom: foot }}
      initialNumToRender={12}
      stickySectionHeadersEnabled={false}
      testID="tree-list"
      renderSectionHeader={({ section }) => (
        <View style={styles.heading}>
          <View style={[styles.twig, { backgroundColor: c.bark }]} />
          <Text variant="title" accessibilityRole="header" style={styles.headingText}>{section.title}</Text>
        </View>
      )}
      renderItem={({ item, index, section }) => (
        <PersonRow
          member={item}
          about={aboutLine(item, item.id === selfId, lang)}
          facts={lines.get(item.id) as string}
          isYou={item.id === selfId}
          mark={traced === null ? undefined : traced.has.has(item.id) ? 'has' : traced.family.has(item.id) ? 'family' : undefined}
          condition={traced === null ? '' : conditionLabel(traced.condition, lang)}
          first={index === 0}
          last={index === section.data.length - 1}
          words={words}
          onPerson={onPerson}
        />
      )}
    />
  );
}

type PersonRowProps = {
  member: Member;
  about: string;
  facts: string;
  isYou: boolean;
  mark?: 'has' | 'family';
  condition: string;
  first: boolean;
  last: boolean;
  words: TreeCopy;
  onPerson: (id: string) => void;
};

const FACE = tokens.touch + tokens.space[3];

const PersonRow = memo(function PersonRow({ member, about, facts, isYou, mark, condition, first, last, words, onPerson }: PersonRowProps) {
  const { c, icon, largeText } = useTheme();
  const ring: LeafRing = mark ?? (isYou ? 'you' : 'none');
  const said = mark === undefined ? null : `${condition}: ${mark === 'has' ? words.hasIt : words.inFamily}`;
  return (
    <PressableScale
      accessibilityLabel={[member.name, about, ...facts.split('\n'), said].filter((part) => part !== null).join('. ')}
      accessibilityHint={words.personHint}
      accessibilityRole="button"
      onPress={() => onPerson(member.id)}
      style={[
        styles.row,
        { backgroundColor: c.surface },
        first ? styles.first : { borderTopColor: c.line, borderTopWidth: tokens.border.hair },
        last && styles.last,
      ]}
      testID={`tree-row-${member.id}`}
    >
      <LeafAvatar face={member.face} age={member.age} size={FACE} ring={ring} />
      <View style={styles.words}>
        <Text variant="label">{member.name}</Text>
        <Text>{about}</Text>
        <Text variant="caption" muted>{facts}</Text>
        {said === null ? null : (
          <View style={[styles.tag, { backgroundColor: mark === 'has' ? c.kin : c.kinBand }]}>
            <KinIcon color={mark === 'has' ? c.onKin : c.text} size={icon.small} />
            <Text variant="caption" style={[styles.tagText, { color: mark === 'has' ? c.onKin : c.text }]}>{said}</Text>
          </View>
        )}
      </View>
      {largeText ? null : <ForwardIcon color={c.textMuted} size={icon.medium} />}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2], paddingHorizontal: tokens.space[3], paddingTop: tokens.space[4], paddingBottom: tokens.space[1] },
  twig: { width: tokens.space[3], height: tokens.space[0], borderRadius: tokens.space[0] },
  headingText: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    minHeight: tokens.touch,
    marginHorizontal: tokens.space[2],
    paddingHorizontal: tokens.space[2],
    paddingVertical: tokens.space[2],
  },
  // The people of one generation share one leaf-cornered panel.
  first: { borderTopLeftRadius: tokens.leaf.card.big, borderTopRightRadius: tokens.leaf.card.small },
  last: { borderBottomRightRadius: tokens.leaf.card.big, borderBottomLeftRadius: tokens.leaf.card.small },
  words: { flex: 1, gap: tokens.space[0] / 2 },
  tag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[0],
    marginTop: tokens.space[0],
    paddingHorizontal: tokens.space[1],
    paddingVertical: tokens.space[0],
    ...leafCorner('chip'),
  },
  tagText: { flexShrink: 1 },
});
