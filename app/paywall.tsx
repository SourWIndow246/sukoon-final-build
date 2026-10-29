import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';

import { useDb } from '../src/db/DbProvider';
import { setSetting } from '../src/db/settings';
import { useTheme } from '../src/theme/ThemeProvider';
import { tokens } from '../src/theme/tokens';
import { Button } from '../src/ui/Button';
import { Card } from '../src/ui/Card';
import { Screen } from '../src/ui/Screen';
import { Text } from '../src/ui/Text';
import { useToast } from '../src/ui/Toast';

const BENEFITS = [
  'Unlimited family members',
  'Bloodline: see what runs in the family',
  'Full health history',
];

const PRICES = ['₹99 / month', '₹799 / year'];

const TICK_SIZE = tokens.space[4];

// Opens as a modal over the Family screen when the free places run out. Plus is a local switch
// in this demo: nothing is bought, nothing is charged, and nothing leaves the phone.
export default function Paywall() {
  const { c } = useTheme();
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  // Normally there is a screen underneath to return to; a link straight to the paywall has none.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'));

  async function tryPlus() {
    if (busy) return;
    setBusy(true);
    try {
      await setSetting(db, 'plus', '1');
    } catch {
      toast.show('Could not turn on Plus. Please try again.');
      setBusy(false);
      return;
    }
    toast.show('Plus is on (demo)');
    close();
  }

  return (
    <Screen scroll title="Sukoon Plus">
      <Text style={styles.lead}>Care for the whole family, with no limit.</Text>

      <View style={styles.benefits}>
        {BENEFITS.map((benefit) => (
          <View key={benefit} style={styles.benefit}>
            <Check color={c.accent} size={TICK_SIZE} />
            <Text style={styles.benefitText}>{benefit}</Text>
          </View>
        ))}
      </View>

      <View style={styles.prices}>
        {PRICES.map((price) => (
          <Card key={price} tone="raised" style={styles.price}>
            <Text variant="title">{price}</Text>
          </Card>
        ))}
      </View>

      <Text style={styles.demo}>This is a demo. No money is charged.</Text>

      <View style={styles.actions}>
        <Button label="Try Plus (demo — no charge)" loading={busy} onPress={tryPlus} />
        <Button label="Not now" variant="ghost" onPress={close} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: { marginBottom: tokens.space[3] },
  benefits: { gap: tokens.space[2], marginBottom: tokens.space[4] },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  benefitText: { flex: 1 },
  prices: { gap: tokens.space[2], marginBottom: tokens.space[4] },
  price: { alignItems: 'center', paddingVertical: tokens.space[3] },
  demo: { marginBottom: tokens.space[3] },
  actions: { gap: tokens.space[1] },
});
