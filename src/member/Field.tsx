import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Text } from '../ui/Text';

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
  const { c } = useTheme();

  return (
    <View style={[styles.field, style]} testID={testID}>
      <Text variant="label">{label}</Text>
      {hint ? <Text variant="caption">{hint}</Text> : null}
      {children}
      {error ? (
        <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={{ color: c.red }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** Chips in rows that wrap onto the next line. */
export function Chips({ children }: { children: ReactNode }) {
  return <View style={styles.chips}>{children}</View>;
}

type TextFieldProps = Omit<TextInputProps, 'style'> & {
  /** Draws the border red while the field has an error under it. */
  invalid?: boolean;
};

// Bigger than the 48 dp minimum: these are the fields people type their family into.
const FIELD_HEIGHT = tokens.touch * 1.25;

/** A big text box in the app's look. */
export function TextField({ invalid = false, multiline = false, ...rest }: TextFieldProps) {
  const { c, t } = useTheme();

  return (
    <TextInput
      placeholderTextColor={c.textMuted}
      selectionColor={c.accent}
      {...rest}
      multiline={multiline}
      style={[
        t.body,
        styles.input,
        multiline && styles.multiline,
        { color: c.text, backgroundColor: c.surface, borderColor: invalid ? c.red : c.textMuted },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  field: { gap: tokens.space[1] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] },
  input: {
    minHeight: FIELD_HEIGHT,
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[1],
    borderWidth: tokens.border.strong,
    borderRadius: tokens.radius.md,
  },
  multiline: { minHeight: tokens.touch * 2.5, textAlignVertical: 'top' },
});
