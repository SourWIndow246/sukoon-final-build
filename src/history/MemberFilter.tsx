import { ScrollView, StyleSheet } from 'react-native';

import type { Member } from '../domain/types';
import { tokens } from '../theme/tokens';
import { FaceChip } from './FaceChip';
import { EVERYONE } from './historyCopy';

type MemberFilterProps = {
  members: Member[];
  /** The chosen person's id, or null for everyone. */
  selectedId: string | null;
  onSelect: (id: string | null) => void;
};

/** A row of small faces to choose whose check-ins to see. It slides sideways when the family is big. */
export function MemberFilter({ members, selectedId, onSelect }: MemberFilterProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled"
    >
      <FaceChip label={EVERYONE} selected={selectedId === null} onPress={() => onSelect(null)} />
      {members.map((member) => (
        <FaceChip
          key={member.id}
          label={member.name}
          face={member.face}
          selected={selectedId === member.id}
          onPress={() => onSelect(member.id)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: tokens.space[1], paddingRight: tokens.space[3] },
});
