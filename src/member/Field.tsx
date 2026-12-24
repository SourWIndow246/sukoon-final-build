import { useState, type ReactNode, type Ref } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { WarningIcon } from '../ui/icons';
import { Text } from '../ui/Text';

/** What is wrong, in words and with its picture. Never in a lamp colour, which would look like a result. */
export function Problem({ children }: { children: string }) {
  const { c, icon } = useTheme();
  return (
    <View accessible accessibilityLabel={children} accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.problem}>
      <WarningIcon color={c.text} size={icon.medium} />
      <Text variant="label" style={styles.words}>
        {children}
      </Text>
    </View>
  );
}

type FieldProps = {
  label: string;
  /** One short line of help under the label. */
  hint?: string;
  /** Plain words about what is wrong, shown right under the field. */
  error?: string;
  /** Names the field for tests: "field-name", "field-age", and so on. */
  testID: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** A label above, the field in the middle and what is wrong beneath it. */
export function Field({ label, hint, error, testID, style, children }: FieldProps) {
  return (
    <View style={[styles.field, style]} testID={testID}>
      <Text variant="label">{label}</Text>
      {hint ? (
        <Text variant="caption" muted>
          {hint}
        </Text>
      ) : null}
      {children}
      {error ? <Problem>{error}</Problem> : null}
    </View>
  );
}

/** Chips in rows that wrap onto the next line. */
export function Chips({ children }: { children: ReactNode }) {
  return <View style={styles.chips}>{children}</View>;
}

type TextFieldProps = Omit<TextInputProps, 'style'> & {
  /** Gives the box a dark, heavy edge while the field has an error under it. */
  invalid?: boolean;
  ref?: Ref<TextInputInstance>;
};

// Bigger than the 48 dp minimum: these are the fields people type their family into.
const FIELD_HEIGHT = tokens.touch * 1.25;

/** A big text box in the app's look, with a bright edge while it is being typed in. */
export function TextField({ invalid = false, multiline = false, onFocus, onBlur, ...rest }: TextFieldProps) {
  const { c, t } = useTheme();
  const [typing, setTyping] = useState(false);

  return (
    <TextInput
      placeholderTextColor={c.textMuted}
      selectionColor={c.accent}
      {...rest}
      multiline={multiline}
      onFocus={(event) => {
        setTyping(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setTyping(false);
        onBlur?.(event);
      }}
      style={[
        t.body,
        styles.input,
        multiline && styles.multiline,
        { color: c.text, backgroundColor: c.surface, borderColor: invalid ? c.text : typing ? c.accent : c.outline },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  field: { gap: tokens.space[1] },
  problem: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[1] },
  words: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] },
  input: {
    minHeight: FIELD_HEIGHT,
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[1],
    borderWidth: tokens.border.strong,
    ...leafCorner('input'),
  },
  multiline: { minHeight: tokens.touch * 2.5, textAlignVertical: 'top' },
});
