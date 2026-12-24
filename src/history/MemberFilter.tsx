import { ScrollView, StyleSheet, View } from 'react-native';

import type { Lang, Member } from '../domain/types';
import { tokens } from '../theme/tokens';
import { LeafAvatar } from '../ui/art';
import { Text } from '../ui/Text';
import { FaceChip } from './FaceChip';
import { everyone, whoseTitle } from './historyCopy';

type MemberFilterProps = {
  members: Member[];
  /** The chosen person's id, or null for everyone. */
  selectedId: string | null;
  lang: Lang;
  onSelect: (id: string | null) => void;
};

// A leaf draws cleanly from 40 dp.
const FACE = tokens.touch - tokens.space[1];
/** Everyone is a few of the family's own faces, one behind the other. */
const TOGETHER = 3;

/** Whose check-ins to see: a row of faces that slides sideways, out to the edges of the screen. */
export function MemberFilter({ members, selectedId, lang, onSelect }: MemberFilterProps) {
  const title = whoseTitle(lang);
  return (
    <View style={styles.filter}>
      <Text variant="caption" muted>
        {title}
      </Text>
      <ScrollView
        horizontal
        accessibilityLabel={title}
        showsHorizontalScrollIndicator={false}
        style={styles.slide}
        contentContainerStyle={styles.row}
        keyboardShouldPersistTaps="handled"
      >
        <FaceChip
          label={everyone(lang)}
          picture={
            <View style={styles.together}>
              {members.slice(0, TOGETHER).map((member, at) => (
                <View key={member.id} style={at > 0 && styles.behind}>
                  <LeafAvatar face={member.face} age={member.age} size={FACE} />
                </View>
              ))}
            </View>
          }
          selected={selectedId === null}
          onPress={() => onSelect(null)}
        />
        {members.map((member) => (
          <FaceChip
            key={member.id}
            label={member.name}
            picture={<LeafAvatar face={member.face} age={member.age} size={FACE} />}
            selected={selectedId === member.id}
            onPress={() => onSelect(member.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  filter: { gap: tokens.space[1] },
  slide: { marginHorizontal: -tokens.space[3] },
  row: { gap: tokens.space[1], paddingHorizontal: tokens.space[3] },
  together: { flexDirection: 'row' },
  behind: { marginLeft: -FACE / 2 },
});
