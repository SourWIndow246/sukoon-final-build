import { StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';

import { PARENTS_MAX } from '../domain/memberForm';
import type { Member } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { FaceAvatar } from '../ui/FaceAvatar';
import { Text } from '../ui/Text';
import { Choice } from './Choice';
import { Field } from './Field';

type ParentPickerProps = {
  /** Who can be picked: already without the member themself and anyone who would make a loop. */
  options: Member[];
  /** Ids of the parents picked so far. */
  selected: string[];
  onChange: (ids: string[]) => void;
};

const FACE_SIZE = tokens.touch;
const TICK_SIZE = tokens.space[4];

/** Up to two people already in the app, to link as this person's biological parents. */
export function ParentPicker({ options, selected, onChange }: ParentPickerProps) {
  const { c } = useTheme();
  const full = selected.length >= PARENTS_MAX;

  function toggle(id: string) {
    if (selected.includes(id)) onChange(selected.filter((parentId) => parentId !== id));
    else if (!full) onChange([...selected, id]);
  }

  return (
    <Field
      hint={options.length > 0 ? 'Optional. Pick up to 2.' : undefined}
      label="Parents in the app"
      testID="field-parents"
    >
      {options.length === 0 ? (
        <Text>No one else is in the app yet.</Text>
      ) : (
        <>
          <View style={styles.list}>
            {options.map((option) => {
              const picked = selected.includes(option.id);
              return (
                <Choice
                  key={option.id}
                  label={option.name}
                  onPress={() => toggle(option.id)}
                  role="checkbox"
                  selected={picked}
                  style={styles.row}
                >
                  <FaceAvatar face={option.face} size={FACE_SIZE} />
                  <Text numberOfLines={1} style={styles.name} variant="label">
                    {option.name}
                  </Text>
                  {picked ? <Check color={c.accent} size={TICK_SIZE} /> : null}
                </Choice>
              );
            })}
          </View>
          {full ? <Text accessibilityLiveRegion="polite">Two parents picked. Tap one to take it off.</Text> : null}
        </>
      )}
    </Field>
  );
}

const styles = StyleSheet.create({
  list: { gap: tokens.space[1] },
  row: {
    minHeight: tokens.touch + tokens.space[2],
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingHorizontal: tokens.space[2],
    paddingVertical: tokens.space[0],
    borderRadius: tokens.radius.md,
  },
  name: { flex: 1 },
});
