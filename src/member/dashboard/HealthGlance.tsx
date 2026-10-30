import { StyleSheet, View } from 'react-native';

import type { Member } from '../../domain/types';
import { tokens } from '../../theme/tokens';
import { Card } from '../../ui/Card';
import { Chip } from '../../ui/Chip';
import { Text } from '../../ui/Text';
import { ageText } from './format';

/** Shown in place of a number or blood group nobody has filled in. */
const MISSING = '—';

/** One fact about the person; read by a screen reader as a single "Weight: 70 kg". */
function Stat({ label, value }: { label: string; value: string | null }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value ?? 'not recorded'}`} style={styles.stat}>
      <Text variant="caption" muted>
        {label}
      </Text>
      <Text variant="label">{value ?? MISSING}</Text>
    </View>
  );
}

function ChipGroup({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <View style={styles.group}>
      <Text variant="label">{title}</Text>
      {items.length === 0 ? (
        <Text muted>{empty}</Text>
      ) : (
        <View style={styles.chips}>
          {items.map((item, index) => (
            <Chip key={`${index}-${item}`} label={item} />
          ))}
        </View>
      )}
    </View>
  );
}

/** Age, gender, weight, height and blood group, then conditions, allergies and medicines. */
export function HealthGlance({ member }: { member: Member }) {
  const { weightKg, heightCm, bloodGroup, medicines } = member;

  return (
    <View style={styles.section}>
      <Text variant="title" accessibilityRole="header">
        Health at a glance
      </Text>
      <Card style={styles.card}>
        <View style={styles.stats}>
          <Stat label="Age" value={ageText(member.age)} />
          <Stat label="Gender" value={member.gender === 'Unspecified' ? null : member.gender} />
          <Stat label="Weight" value={weightKg === undefined ? null : `${weightKg} kg`} />
          <Stat label="Height" value={heightCm === undefined ? null : `${heightCm} cm`} />
          <Stat label="Blood group" value={bloodGroup ?? null} />
        </View>
        <ChipGroup title="Conditions" items={member.conditions} empty="No conditions recorded" />
        <ChipGroup title="Allergies" items={member.allergies} empty="No allergies recorded" />
        <View style={styles.group}>
          <Text variant="label">Medicines</Text>
          {medicines.length === 0 ? (
            <Text muted>No medicines recorded</Text>
          ) : (
            medicines.map((medicine, index) => <Text key={`${index}-${medicine}`}>{medicine}</Text>)
          )}
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.space[2] },
  card: { gap: tokens.space[3] },
  // Two to a row: each takes just under half, then grows to share what the gap leaves.
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] },
  stat: { flexBasis: '45%', flexGrow: 1 },
  group: { gap: tokens.space[1] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] },
});
