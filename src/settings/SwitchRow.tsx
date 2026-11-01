import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Text } from '../ui/Text';

type SwitchRowProps = {
  label: string;
  /** A line of plain words under the row saying what the switch does. */
  hint?: string;
  value: boolean;
  onToggle: () => void;
  testID: string;
};

/**
 * One on/off choice. The whole row is the switch, so it is easy to hit and a screen reader finds one
 * control, named by `label`. The drawn switch only shows the state; it takes no touches of its own.
 */
export function SwitchRow({ label, hint, value, onToggle, testID }: SwitchRowProps) {
  const { c } = useTheme();

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityState={{ checked: value }}
        onPress={onToggle}
        style={styles.row}
        testID={testID}
      >
        <Text variant="label" style={styles.label}>
          {label}
        </Text>
        {/* Only drawn: the row above is what a finger and a screen reader use. */}
        <View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <Switch
            value={value}
            trackColor={{ false: c.line, true: c.primary }}
            thumbColor={value ? c.onPrimary : c.textMuted}
          />
        </View>
      </Pressable>
      {hint ? <Text variant="caption">{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[1] },
  row: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  label: { flexShrink: 1 },
});
