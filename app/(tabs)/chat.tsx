import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FilePlus, UserPlus } from 'lucide-react-native';

import { useDb } from '../../src/db/DbProvider';
import { listMembers } from '../../src/db/members';
import { livingMembers } from '../../src/domain/family';
import { ADD_PRESCRIPTION, ADD_PRESCRIPTION_HINT } from '../../src/prescriptions/prescriptionCopy';
import { tokens } from '../../src/theme/tokens';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/Card';
import { FaceTile } from '../../src/ui/FaceTile';
import { Screen } from '../../src/ui/Screen';
import { Text } from '../../src/ui/Text';
import { useFocusLoad } from '../../src/ui/useFocusLoad';

/** The Care chat tab: who is unwell? One tap on a face opens a care chat about them. */
export default function Chat() {
  const db = useDb();
  const router = useRouter();
  const { data: members, error, reload } = useFocusLoad(async () => livingMembers(await listMembers(db)), [db]);

  return (
    <Screen scroll edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text variant="display" accessibilityRole="header">
          Who is unwell?
        </Text>
        <Text muted>Kiski tabiyat theek nahi hai?</Text>
      </View>

      {members === null ? (
        error ? (
          <View style={styles.problem}>
            <Text>We could not open your family list.</Text>
            <Button label="Try again" variant="secondary" onPress={reload} />
          </View>
        ) : null
      ) : members.length === 0 ? (
        <Card style={styles.empty} testID="chat-empty">
          <Text variant="label">Nobody to ask about yet</Text>
          <Text>Add the person you look after, and Sukoon can ask about how they feel.</Text>
          <Button label="Add a family member" icon={UserPlus} onPress={() => router.push('/member/edit')} />
        </Card>
      ) : (
        <>
          <View style={styles.grid}>
            {members.map((member, index) => (
              <View key={member.id} style={styles.cell}>
                <FaceTile
                  member={member}
                  index={index}
                  hint="Opens a care chat about them."
                  onPress={() => router.push(`/chat/${encodeURIComponent(member.id)}`)}
                />
              </View>
            ))}
            {/* An odd tile out would stretch across the row; an empty cell keeps it tile-sized. */}
            {members.length % 2 === 1 ? <View style={styles.cell} /> : null}
          </View>
          <View style={styles.prescription}>
            <Button
              label={ADD_PRESCRIPTION}
              icon={FilePlus}
              variant="secondary"
              onPress={() => router.push('/prescription/new')}
            />
            <Text muted>{ADD_PRESCRIPTION_HINT}</Text>
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: tokens.space[1], marginBottom: tokens.space[4] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] },
  // Two to a row: each takes just under half, then grows to share what the gap leaves.
  cell: { flexBasis: '45%', flexGrow: 1 },
  empty: { gap: tokens.space[2], padding: tokens.space[4], borderRadius: tokens.radius.lg },
  prescription: { gap: tokens.space[1], marginTop: tokens.space[4] },
  problem: { gap: tokens.space[3] },
});
