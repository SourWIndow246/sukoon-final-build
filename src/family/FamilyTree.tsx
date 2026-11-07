import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useDb } from '../db/DbProvider';
import { listMembers } from '../db/members';
import { familyCondition, familyLayers } from '../domain/family';
import type { Member } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { FaceAvatar } from '../ui/FaceAvatar';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { useFocusLoad } from '../ui/useFocusLoad';
import { EMPTY_TREE, FAMILY_TREE, childOf, generationTitle } from './treeCopy';

const FACE_SIZE = tokens.touch * 1.25;

/** The family-history conditions this person has or carries, each once. */
function carried(member: Member): string[] {
  const conditions = [...member.familyFlags, ...member.conditions].map((raw) => familyCondition(raw));
  return [...new Set(conditions.filter((c): c is string => c !== null))];
}

function PersonCard({ member, parents, onPress }: { member: Member; parents: string[]; onPress: () => void }) {
  const { c } = useTheme();
  const conditions = carried(member);
  const label = [member.name, member.relation, parents.length > 0 ? childOf(parents) : '', ...conditions]
    .filter((part) => part !== '')
    .join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}
    >
      <FaceAvatar face={member.face} size={FACE_SIZE} />
      <View style={styles.cardText}>
        <Text variant="label">{member.name}</Text>
        {member.relation.trim() !== '' ? <Text muted>{member.relation}</Text> : null}
        {parents.length > 0 ? <Text variant="caption">{childOf(parents)}</Text> : null}
        {conditions.length > 0 ? (
          <View style={styles.chips}>
            {conditions.map((condition) => (
              <Chip key={condition} label={condition} />
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * The family laid out by generation, oldest first, from the parent links people were given. Each
 * card says whose child the person is and which family-history conditions they carry, and opens
 * their page. Nothing is drawn between cards: lines do not fit a phone's width.
 */
export function FamilyTree() {
  const db = useDb();
  const router = useRouter();
  const { data } = useFocusLoad(() => listMembers(db), [db]);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'));

  const members = data ?? [];
  const layers = familyLayers(members);
  const nameOf = new Map(members.map((m) => [m.id, m.name]));

  return (
    <Screen scroll title={FAMILY_TREE}>
      <View style={styles.page}>
        {data !== null && members.length === 0 ? <Text>{EMPTY_TREE}</Text> : null}
        {layers.map((layer, index) => (
          <View key={index} style={styles.generation}>
            <Text variant="title" accessibilityRole="header">
              {generationTitle(index, layers.length)}
            </Text>
            {layer.map((member) => (
              <PersonCard
                key={member.id}
                member={member}
                parents={member.parentIds.map((id) => nameOf.get(id)).filter((name): name is string => name !== undefined)}
                onPress={() => router.push(`/member/${encodeURIComponent(member.id)}`)}
              />
            ))}
          </View>
        ))}
        <Button label="Back" variant="ghost" onPress={close} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: tokens.space[4] },
  generation: { gap: tokens.space[2] },
  card: {
    flexDirection: 'row',
    gap: tokens.space[3],
    padding: tokens.space[3],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
  },
  cardText: { flex: 1, gap: tokens.space[0] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1], marginTop: tokens.space[1] },
});
