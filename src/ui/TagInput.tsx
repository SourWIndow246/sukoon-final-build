import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { say, useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { Button } from './Button';
import { Chip } from './Chip';
import { tick } from './haptics';
import { CloseIcon, PlusIcon } from './icons';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

type TagInputProps = {
  value: string[];
  onChange: (next: string[]) => void;
  /** Quick picks. Ones already added are left out, and typing narrows the rest. */
  suggestions: string[];
  /** What a tag or a quick pick is called on the screen. The stored word is what `value` holds. */
  labelOf?: (stored: string) => string;
  /** What a screen reader calls the field, such as "Allergies". The words left out below follow the app's language. */
  label?: string;
  placeholder?: string;
  addLabel?: string;
  /** Said before the tag's name on its remove button, as in "Remove Peanuts". */
  removeLabel?: string;
  /** What the field starts with, typed before but not added. Read once, when the field first shows. */
  initialDraft?: string;
  /** Told whatever is typed in the field, and '' once it is added or cleared, so a screen can use text not yet added. */
  onDraftChange?: (draft: string) => void;
};

const clean = (raw: string) => raw.trim().replace(/\s+/g, ' ');
const asStored = (stored: string) => stored;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** A list of short words, such as allergies or medicines, typed in or picked from suggestions. */
export function TagInput({
  value,
  onChange,
  suggestions,
  labelOf = asStored,
  label,
  placeholder,
  addLabel,
  removeLabel,
  initialDraft = '',
  onDraftChange,
}: TagInputProps) {
  const { c, t, icon, easyReading, largeText } = useTheme();
  const lang = useLang();
  const [draft, setDraftState] = useState(initialDraft);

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
      !value.some((existing) => same(existing, suggestion)) &&
      (suggestion.toLowerCase().includes(typed) || labelOf(suggestion).toLowerCase().includes(typed)),
  );

  return (
    <View style={styles.root}>
      {value.length > 0 && (
        <View style={styles.wrap}>
          {value.map((tag) => (
            <PressableScale
              key={tag}
              accessibilityLabel={
                removeLabel === undefined
                  ? say(lang, `Remove ${labelOf(tag)}`, `${labelOf(tag)} हटाएँ`, `${labelOf(tag)} hatayein`)
                  : `${removeLabel} ${labelOf(tag)}`
              }
              accessibilityRole="button"
              onPress={() => {
                tick();
                onChange(value.filter((existing) => existing !== tag));
              }}
              style={[styles.tag, easyReading && styles.tall, { backgroundColor: c.raised }]}
            >
              <Text variant="label" style={styles.tagWords}>
                {labelOf(tag)}
              </Text>
              <CloseIcon color={c.accent} size={icon.small} />
            </PressableScale>
          ))}
        </View>
      )}

      {/* With large text the button goes below the field, so both have the whole width. */}
      <View style={largeText ? styles.stack : styles.row}>
        <TextInput
          accessibilityLabel={label ?? say(lang, 'Type here to add', 'जोड़ने के लिए यहाँ लिखें', 'Jodne ke liye yahan likhein')}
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
            easyReading && styles.tall,
            !largeText && styles.grow,
            { color: c.text, backgroundColor: c.surface, borderColor: c.outline },
          ]}
          submitBehavior="submit"
          value={draft}
        />
        <Button
          disabled={clean(draft) === ''}
          icon={PlusIcon}
          label={addLabel ?? say(lang, 'Add', 'जोड़ें', 'Jodein')}
          onPress={() => add(draft)}
          variant="secondary"
        />
      </View>

      {picks.length > 0 && (
        <View style={styles.wrap}>
          {picks.map((suggestion) => (
            <Chip key={suggestion} label={labelOf(suggestion)} onPress={() => add(suggestion)} />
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
  stack: { gap: tokens.space[1] },
  grow: { flex: 1 },
  tall: { minHeight: tokens.touch + tokens.space[1] },
  field: {
    minHeight: tokens.touch,
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[1],
    borderWidth: tokens.border.strong,
    ...leafCorner('input'),
  },
  tag: {
    minHeight: tokens.touch,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[1],
    paddingVertical: tokens.space[1],
    paddingLeft: tokens.space[3],
    paddingRight: tokens.space[2],
    ...leafCorner('chip'),
  },
  tagWords: { flexShrink: 1 },
});
