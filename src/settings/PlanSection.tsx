import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useDb } from '../db/DbProvider';
import { setSetting } from '../db/settings';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { ConfirmSheet } from './ConfirmSheet';
import { Section } from './Section';
import {
  PLAN,
  PLAN_DEMO_NOTE,
  PLAN_FREE,
  PLAN_PLUS,
  PLAN_SWITCH,
  PLUS_OFF_FAILED,
  PLUS_OFF_TOAST,
  TURN_OFF_PLUS,
  TURN_OFF_PLUS_NO,
  TURN_OFF_PLUS_YES,
} from './settingsCopy';

type PlanSectionProps = {
  plus: boolean;
  /** Called once Plus is turned off, so the screen reads the plan back. */
  onChanged: () => void;
};

/**
 * Free or Plus (demo). Nothing is bought: turning Plus on goes through the paywall, which switches it
 * on locally, and turning it off asks first. The whole row is the switch, so it is easy to hit.
 */
export function PlanSection({ plus, onChanged }: PlanSectionProps) {
  const { c } = useTheme();
  const db = useDb();
  const router = useRouter();
  const toast = useToast();

  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    if (!plus) {
      router.push('/paywall');
      return;
    }
    setError(null);
    setAsking(true);
  }

  async function turnOff() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await setSetting(db, 'plus', '0');
    } catch {
      setError(PLUS_OFF_FAILED);
      setBusy(false);
      return;
    }
    setBusy(false);
    setAsking(false);
    toast.show(PLUS_OFF_TOAST);
    onChanged();
  }

  return (
    <Section title={PLAN}>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={PLAN_SWITCH}
        accessibilityState={{ checked: plus }}
        onPress={toggle}
        style={styles.row}
      >
        <Text variant="label">{plus ? PLAN_PLUS : PLAN_FREE}</Text>
        {/* Only drawn: the row above is what a finger and a screen reader use. */}
        <View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <Switch
            value={plus}
            trackColor={{ false: c.line, true: c.primary }}
            thumbColor={plus ? c.onPrimary : c.textMuted}
          />
        </View>
      </Pressable>
      <Text variant="caption">{PLAN_DEMO_NOTE}</Text>

      <ConfirmSheet
        visible={asking}
        question={TURN_OFF_PLUS}
        confirmLabel={TURN_OFF_PLUS_YES}
        cancelLabel={TURN_OFF_PLUS_NO}
        onConfirm={() => void turnOff()}
        onCancel={() => setAsking(false)}
        busy={busy}
        error={error}
      />
    </Section>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
});
