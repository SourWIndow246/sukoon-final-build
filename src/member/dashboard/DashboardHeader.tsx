import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Pencil } from 'lucide-react-native';

import type { Member } from '../../domain/types';
import { tokens } from '../../theme/tokens';
import { Button } from '../../ui/Button';
import { FaceAvatar } from '../../ui/FaceAvatar';
import { Text } from '../../ui/Text';
import { ageText } from './format';

const FACE_SIZE = tokens.touch * 2;

/** A large face, the name on one line, age and relation, and a way to edit the person. */
export function DashboardHeader({ member }: { member: Member }) {
  const router = useRouter();
  const about = [ageText(member.age), member.relation].filter((part) => part !== '').join(' · ');

  return (
    <View style={styles.header}>
      <FaceAvatar face={member.face} size={FACE_SIZE} />
      <View style={styles.text}>
        <Text variant="title" accessibilityRole="header" numberOfLines={1}>
          {member.name}
        </Text>
        <Text>{about}</Text>
        <Button
          label="Edit"
          icon={Pencil}
          variant="secondary"
          onPress={() => router.push(`/member/edit?id=${encodeURIComponent(member.id)}`)}
          style={styles.edit}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  // Takes the room beside the face, so a long name is cut short rather than pushed off screen.
  text: { flex: 1, gap: tokens.space[0] },
  edit: { alignSelf: 'flex-start', marginTop: tokens.space[1] },
});
