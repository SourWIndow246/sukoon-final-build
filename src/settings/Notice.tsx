import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button, type ButtonIcon } from '../ui/Button';
import { WarningIcon } from '../ui/icons';
import { Text } from '../ui/Text';

type NoticeProps = {
  /** What is wrong, in plain words. */
  text: string;
  /** What to do about it. */
  action?: { label: string; icon?: ButtonIcon; onPress: () => void };
};

/** Something that did not work, said where it happened, with the way out under it. It stays until it is put right. */
export function Notice({ text, action }: NoticeProps) {
  const { c, icon, largeText } = useTheme();
  return (
    <View style={styles.notice}>
      <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.words}>
        {largeText ? null : <WarningIcon color={c.text} size={icon.medium} />}
        <Text variant="label" style={styles.text}>
          {text}
        </Text>
      </View>
      {action ? <Button {...action} variant="secondary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { gap: tokens.space[2] },
  words: { flexDirection: 'row', gap: tokens.space[2] },
  text: { flex: 1 },
});
