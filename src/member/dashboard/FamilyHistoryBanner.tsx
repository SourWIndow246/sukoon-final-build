import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';

import type { Lang, Member } from '../../domain/types';
import { treeCopy } from '../../family/treeCopy';
import { conditionLabel, relationLabel } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { LeafAvatar, leafHeight } from '../../ui/art';
import { Button } from '../../ui/Button';
import { KinIcon, TreeIcon } from '../../ui/icons';
import { Text } from '../../ui/Text';
import { useOpenOnce } from '../../ui/useOpenOnce';
import { historySentence, passesTo, type FamilyHistory } from './familyHistory';
import { personCopy } from './personCopy';

const GUTTER = tokens.space[3];
const WAVE = tokens.space[2];
const LEAF = tokens.touch + tokens.space[1];
/** The least a name needs under a leaf. */
const SLOT = LEAF + tokens.space[4];

/** The upper or lower edge of the band: one slow bend across the screen. */
function Edge({ width, lower = false }: { width: number; lower?: boolean }) {
  const { c } = useTheme();
  const d = lower
    ? `M0 0H${width}V${WAVE * 0.4}C${width * 0.7} ${WAVE * 1.3} ${width * 0.35} ${-WAVE * 0.1} 0 ${WAVE * 0.8}Z`
    : `M0 ${WAVE}V${WAVE * 0.5}C${width * 0.3} ${-WAVE * 0.3} ${width * 0.65} ${WAVE * 1.2} ${width} ${WAVE * 0.2}V${WAVE}Z`;
  return (
    <Svg width={width} height={WAVE} style={lower ? styles.lower : styles.upper}>
      <Path d={d} fill={c.kinBand} />
    </Svg>
  );
}

/** How the condition came down: a line only between a parent and their child, dots to someone it is only noted for. */
function Links({ people, slot }: { people: Member[]; slot: number }) {
  const { c } = useTheme();
  const y = leafHeight(LEAF) * 0.6;
  const half = LEAF / 2 + tokens.space[0];
  return (
    <Svg width={slot * people.length} height={leafHeight(LEAF)} style={styles.links}>
      {people.slice(1).map((person, i) => {
        if (!passesTo(people[i], person)) return null;
        const last = i === people.length - 2;
        const from = slot * (i + 0.5) + half;
        const to = slot * (i + 1.5) - half;
        return (
          <Path
            key={person.id}
            d={`M${from} ${y}C${from + (to - from) / 2} ${y + 4} ${from + (to - from) / 2} ${y - 4} ${to} ${y}`}
            fill="none"
            stroke={c.kin}
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={last ? '0.1 9' : undefined}
            testID="kin-link"
          />
        );
      })}
    </Svg>
  );
}

type FamilyHistoryBannerProps = { member: Member; history: FamilyHistory; lang: Lang };

/**
 * What is noted in the family, on its own violet band: never a lamp colour, which would look like a
 * result, and never a word about what may happen. The sentences say all of it; the faces only show it.
 */
export function FamilyHistoryBanner({ member, history, lang }: FamilyHistoryBannerProps) {
  const { c, t, icon, largeText } = useTheme();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const once = useOpenOnce();
  const words = personCopy(lang);
  const tree = treeCopy(lang);
  const { lines, relatives, alsoNoted } = history;

  const slots = Math.floor((width - GUTTER * 2) / SLOT);
  // The nearest ones when not everybody fits; everyone is named in the sentences.
  const shown = [...relatives.slice(-(slots - 1)), member];
  const slot = Math.min((width - GUTTER * 2) / shown.length, SLOT * 1.25);
  const hasOne = new Set(lines.flatMap((line) => line.has.map((relative) => relative.id)));

  return (
    <View style={styles.bleed} testID="family-history-banner">
      <Edge width={width} />
      <View style={[styles.band, { backgroundColor: c.kinBand }]}>
        <View style={styles.title}>
          <KinIcon color={c.kin} size={icon.tab} />
          <Text variant="title" accessibilityRole="header" style={styles.fill}>
            {words.history}
          </Text>
        </View>
        {lines.map((line) => {
          const name = conditionLabel(line.condition, lang);
          const sentence = historySentence(line, lang);
          // Every one of these sentences opens with the condition.
          return (
            <Text key={line.condition} accessibilityLabel={sentence}>
              <Text style={{ color: c.kin, fontFamily: t.family.bold }}>{name}</Text>
              {sentence.slice(name.length)}
            </Text>
          );
        })}
        {alsoNoted.length === 0 ? null : <Text>{tree.familyHas(alsoNoted.map((x) => conditionLabel(x, lang)))}</Text>}

        {largeText || relatives.length === 0 ? null : (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.faces}
            testID="family-history-faces"
          >
            <Links people={shown} slot={slot} />
            {shown.map((person) => (
              <View key={person.id} style={[styles.person, { width: slot }]}>
                <LeafAvatar
                  face={person.face}
                  age={person.age}
                  size={LEAF}
                  ring={person !== member && hasOne.has(person.id) ? 'has' : 'family'}
                />
                <Text variant="caption" numberOfLines={2} style={[styles.centred, { fontFamily: t.family.bold }]}>
                  {person.name}
                </Text>
                <Text variant="caption" numberOfLines={2} style={styles.centred}>
                  {person === member || !hasOne.has(person.id) ? tree.inFamily : relationLabel(person.relation, lang)}
                </Text>
              </View>
            ))}
          </View>
        )}

        <Text>{tree.tellDoctor}</Text>
        {lines.length === 0 ? null : (
          <Button
            label={words.seeInTree}
            icon={TreeIcon}
            variant="ghost"
            onPress={() =>
              once(() => router.push({ pathname: '/family-tree', params: { focus: member.id, trace: lines[0].condition } }))
            }
            style={styles.tree}
          />
        )}
      </View>
      <Edge width={width} lower />
    </View>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -GUTTER },
  // Half a dp over the band, so no line of the page shows between them.
  upper: { marginBottom: -0.5 },
  lower: { marginTop: -0.5 },
  band: { gap: tokens.space[2], paddingHorizontal: GUTTER, paddingVertical: tokens.space[2] },
  title: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  fill: { flex: 1 },
  faces: { flexDirection: 'row', justifyContent: 'center', paddingVertical: tokens.space[0] },
  links: { position: 'absolute', top: tokens.space[0], alignSelf: 'center' },
  person: { alignItems: 'center', paddingHorizontal: tokens.space[0] / 2 },
  centred: { textAlign: 'center' },
  tree: { alignSelf: 'flex-start', paddingHorizontal: 0 },
});
