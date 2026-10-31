import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Plus, X } from 'lucide-react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from './Button';
import { Chip } from './Chip';
import { Text } from './Text';

type TagInputProps = {
  value: string[];
  onChange: (next: string[]) => void;
  /** Quick picks. Ones already added are left out, and typing narrows the rest. */
  suggestions: string[];
  /** What a screen reader calls the field, such as "Allergies". */
  label?: string;
  placeholder?: string;
  addLabel?: string;
  /** Said before the tag's name on its remove button, as in "Remove Peanuts". */
  removeLabel?: string;
  /** Told whatever is typed in the field, and '' once it is added or cleared, so a screen can use text not yet added. */
  onDraftChange?: (draft: string) => void;
};

const ICON_SIZE = tokens.space[4];

const clean = (raw: string) => raw.trim().replace(/\s+/g, ' ');
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** A list of short words, such as allergies or medicines, typed in or picked from suggestions. */
export function TagInput({
  value,
  onChange,
  suggestions,
  label = 'Type here to add',
  placeholder,
  addLabel = 'Add',
  removeLabel = 'Remove',
  onDraftChange,
}: TagInputProps) {
  const { c, t } = useTheme();
  const [draft, setDraftState] = useState('');

  function setDraft(next: string) {
    setDraftState(next);
    onDraftChange?.(next);
  }

  /** Adds `raw` unless it is blank or already there in any capitalisation. */
  function add(raw: string) {
    const tag = clean(raw);
    if (tag !== '' && !value.some((existing) => same(existing, tag))) onChange([...value, tag]);
    setDraft('');
  }

  const typed = clean(draft).toLowerCase();
  const picks = suggestions.filter(
    (suggestion) =>
      !value.some((existing) => same(existing, suggestion)) && suggestion.toLowerCase().includes(typed),
  );

  return (
    <View style={styles.root}>
      {value.length > 0 && (
        <View style={styles.wrap}>
          {value.map((tag) => (
            <Pressable
              key={tag}
              accessibilityLabel={`${removeLabel} ${tag}`}
              accessibilityRole="button"
              onPress={() => onChange(value.filter((existing) => existing !== tag))}
              style={[styles.tag, { backgroundColor: c.raised, borderColor: c.line }]}
            >
              <Text variant="label">{tag}</Text>
              <X color={c.accent} size={ICON_SIZE} />
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.row}>
        <TextInput
          accessibilityLabel={label}
          autoCorrect={false}
          onChangeText={setDraft}
          onSubmitEditing={() => add(draft)}
          placeholder={placeholder}
          placeholderTextColor={c.textMuted}
          returnKeyType="done"
          selectionColor={c.accent}
          style={[
            t.body,
            styles.field,
            { color: c.text, backgroundColor: c.surface, borderColor: c.textMuted },
          ]}
          submitBehavior="submit"
          value={draft}
        />
        <Button
          disabled={clean(draft) === ''}
          icon={Plus}
          label={addLabel}
          onPress={() => add(draft)}
          variant="secondary"
        />
      </View>

      {picks.length > 0 && (
        <View style={styles.wrap}>
          {picks.map((suggestion) => (
            <Chip key={suggestion} label={suggestion} onPress={() => add(suggestion)} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: tokens.space[2] },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  field: {
    flex: 1,
    minHeight: tokens.touch,
    paddingHorizontal: tokens.space[3],
    borderWidth: tokens.border.strong,
    borderRadius: tokens.radius.md,
  },
  tag: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[1],
    paddingLeft: tokens.space[3],
    paddingRight: tokens.space[2],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.lg,
  },
});
