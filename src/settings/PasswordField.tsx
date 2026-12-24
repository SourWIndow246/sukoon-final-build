import { StyleSheet, View } from 'react-native';

import { hidePassword, showPassword } from '../backup/backupCopy';
import { useLang } from '../i18n';
import { TextField } from '../member/Field';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';

type PasswordFieldProps = {
  label: string;
  value: string;
  /** Written out, so that a slip can be seen: a mistyped password would lose the backup. */
  shown: boolean;
  /** A password being made now, which the phone may offer to remember. */
  fresh?: boolean;
  onChangeText: (text: string) => void;
};

/** A labelled box for a password. Nothing corrects, capitalises or learns what is typed in it. */
export function PasswordField({ label, value, shown, fresh = false, onChangeText }: PasswordFieldProps) {
  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <TextField
        accessibilityLabel={label}
        autoCapitalize="none"
        autoComplete={fresh ? 'new-password' : 'current-password'}
        autoCorrect={false}
        secureTextEntry={!shown}
        value={value}
        onChangeText={onChangeText}
      />
    </View>
  );
}

/** Shows or hides what is typed in the boxes above it. */
export function ShowPassword({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  const lang = useLang();
  return <Button label={shown ? hidePassword(lang) : showPassword(lang)} variant="ghost" onPress={onToggle} />;
}

const styles = StyleSheet.create({
  field: { gap: tokens.space[1] },
});
