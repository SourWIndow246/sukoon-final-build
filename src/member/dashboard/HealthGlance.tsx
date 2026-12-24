import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatDay } from '../../domain/dateText';
import type { Lang, Member } from '../../domain/types';
import { allergyLabel, conditionLabel, genderLabel } from '../../i18n';
import { shareWithDoctor } from '../../result/resultCopy';
import { useTheme } from '../../theme/ThemeProvider';
import { leafCorner, tokens } from '../../theme/tokens';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import {
  AllergyIcon,
  BloodIcon,
  ClockIcon,
  DoctorIcon,
  DoctorPageIcon,
  HeightIcon,
  MedicineIcon,
  PlusIcon,
  VaccineIcon,
  WeightIcon,
  type SukoonIcon,
} from '../../ui/icons';
import { Text } from '../../ui/Text';
import { personCopy } from './personCopy';

type FactProps = {
  icon: SukoonIcon;
  label: string;
  /** What is noted, one line each. Empty says so in words. */
  lines: string[];
  lang: Lang;
  children?: ReactNode;
};

/** One fact: its picture, what it is, and what is noted. A screen reader hears it as one sentence. */
function Fact({ icon: Icon, label, lines, lang }: FactProps) {
  const { c, icon, largeText } = useTheme();
  const { notNoted } = personCopy(lang);
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${lines.length === 0 ? notNoted : lines.join(', ')}`}
      style={largeText ? styles.stacked : styles.fact}
    >
      <Icon color={c.accent} size={icon.tab} />
      <View style={largeText ? null : styles.words}>
        <Text variant="caption" muted>
          {label}
        </Text>
        {lines.length === 0 ? (
          <Text muted>{notNoted}</Text>
        ) : (
          lines.map((line, index) => (
            <Text key={`${index}-${line}`} variant="label">
              {line}
            </Text>
          ))
        )}
      </View>
    </View>
  );
}

/** The blood group in big letters: the one fact that is read out over a phone. */
function Blood({ group, lang }: { group: string | undefined; lang: Lang }) {
  const { c, icon, largeText } = useTheme();
  const { blood, notNoted } = personCopy(lang);
  return (
    <View
      accessible
      accessibilityLabel={`${blood}: ${group ?? notNoted}`}
      style={[styles.blood, largeText && styles.bloodWide, { backgroundColor: c.raised }]}
      testID="blood-group"
    >
      <BloodIcon color={c.accent} size={icon.tab} />
      {group === undefined ? (
        <Text variant="caption" style={styles.centred}>
          {notNoted}
        </Text>
      ) : (
        <Text variant="display">{group}</Text>
      )}
      <Text variant="caption" style={styles.centred}>
        {blood}
      </Text>
    </View>
  );
}

type HealthGlanceProps = {
  member: Member;
  lang: Lang;
  /** Opens the form at the health part. */
  onAdd: () => void;
  /** Makes the page for the doctor. */
  onShare: () => void;
  sharing: boolean;
};

/**
 * What a doctor asks for first, together on the page's one card: blood group, allergies, health
 * conditions and medicines, as the family noted them. What nobody has written down says so.
 */
export function HealthGlance({ member, lang, onAdd, onShare, sharing }: HealthGlanceProps) {
  const { c, largeText } = useTheme();
  const words = personCopy(lang);
  const { bloodGroup, allergies, conditions, medicines, passedAway } = member;
  const noted = [bloodGroup === undefined ? [] : [bloodGroup], allergies, conditions, medicines];
  const nothing = noted.every((list) => list.length === 0);
  const missing = noted.some((list) => list.length === 0);
  const divider = [styles.divided, { borderColor: c.line }];

  return (
    <Card style={styles.card}>
      <Text variant="title" accessibilityRole="header">
        {passedAway ? words.memoryTitle : words.doctorTitle}
      </Text>
      {nothing ? (
        <>
          <Text>{words.nothingNoted}</Text>
          <Button label={words.addHealth} icon={PlusIcon} variant="secondary" onPress={onAdd} />
        </>
      ) : (
        <>
          <View style={largeText ? styles.column : styles.first}>
            <Blood group={bloodGroup} lang={lang} />
            <View style={largeText ? null : styles.words}>
              <Fact icon={AllergyIcon} label={words.allergies} lines={allergies.map((a) => allergyLabel(a, lang))} lang={lang} />
            </View>
          </View>
          <View style={divider}>
            <Fact icon={DoctorIcon} label={words.conditions} lines={conditions.map((x) => conditionLabel(x, lang))} lang={lang} />
          </View>
          <View style={divider}>
            <Fact icon={MedicineIcon} label={words.medicines} lines={medicines} lang={lang} />
          </View>
          {passedAway ? null : (
            <Button label={shareWithDoctor(lang)} icon={DoctorPageIcon} variant="secondary" loading={sharing} onPress={onShare} />
          )}
          {missing ? <Button label={words.addRest} icon={PlusIcon} variant="ghost" onPress={onAdd} /> : null}
        </>
      )}
    </Card>
  );
}

/** A birth date as far as it is known: the day, or only the month and year, or only the year. */
function bornText(bornOn: string, lang: Lang): string {
  if (bornOn.length === 4) return bornOn;
  if (bornOn.length === 10) return formatDay(bornOn, lang);
  return formatDay(`${bornOn}-01`, lang).replace(/^\d+ /, '');
}

/** The rest of what is noted, straight on the page. Only what there is: this is not a form to fill. */
export function OtherDetails({ member, lang }: { member: Member; lang: Lang }) {
  const { largeText } = useTheme();
  const words = personCopy(lang);
  const { weightKg, heightCm, gender, bornOn, vaccines } = member;
  const facts: { icon: SukoonIcon; label: string; value: string }[] = [
    ...(weightKg === undefined ? [] : [{ icon: WeightIcon, label: words.weight, value: words.kilos(weightKg) }]),
    ...(heightCm === undefined ? [] : [{ icon: HeightIcon, label: words.height, value: words.centimetres(heightCm) }]),
    ...(bornOn === null ? [] : [{ icon: ClockIcon, label: words.born, value: bornText(bornOn, lang) }]),
  ];
  const lines = gender === 'Unspecified' ? [] : [`${words.gender}: ${genderLabel(gender, lang)}`];
  if (facts.length === 0 && lines.length === 0 && vaccines.trim() === '') return null;

  return (
    <View style={styles.section} testID="section-details">
      <Text variant="title" accessibilityRole="header">
        {words.more}
      </Text>
      <View style={largeText ? styles.column : styles.grid}>
        {facts.map(({ icon, label, value }) => (
          <View key={label} style={largeText ? null : styles.half}>
            <Fact icon={icon} label={label} lines={[value]} lang={lang} />
          </View>
        ))}
      </View>
      {vaccines.trim() === '' ? null : <Fact icon={VaccineIcon} label={words.vaccines} lines={[vaccines.trim()]} lang={lang} />}
      {lines.map((line) => (
        <Text key={line} muted>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.space[3] },
  card: { gap: tokens.space[3], padding: tokens.space[4] - tokens.space[0] },
  column: { gap: tokens.space[3] },
  first: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[2] },
  stacked: { gap: tokens.space[0] },
  words: { flex: 1 },
  divided: { paddingTop: tokens.space[3], borderTopWidth: tokens.border.hair },
  blood: {
    width: tokens.touch * 2.25,
    alignItems: 'center',
    paddingHorizontal: tokens.space[0],
    paddingVertical: tokens.space[2],
    ...leafCorner('button'),
  },
  bloodWide: { width: '100%' },
  centred: { textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] },
  // Two to a row: each takes just under half, then grows to share what the gap leaves.
  half: { flexBasis: '45%', flexGrow: 1 },
});
