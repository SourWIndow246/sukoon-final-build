import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useDb } from '../../src/db/DbProvider';
import { MemberDashboard } from '../../src/member/dashboard/MemberDashboard';
import { loadDashboard } from '../../src/member/dashboard/loadDashboard';
import { tokens } from '../../src/theme/tokens';
import { Button } from '../../src/ui/Button';
import { Screen } from '../../src/ui/Screen';
import { Text } from '../../src/ui/Text';
import { useFocusLoad } from '../../src/ui/useFocusLoad';

// One person's page, opened from a tap on their face on the Family screen. It reads again every
// time it comes back into view, so what was changed in the editor shows on return.
export default function MemberPage() {
  const db = useDb();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = (Array.isArray(params.id) ? params.id[0] : params.id) ?? '';

  const { data, error, loading, reload } = useFocusLoad(() => loadDashboard(db, id), [db, id]);

  // Normally there is a screen underneath to return to; a link straight to a person has none.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'));

  // Nothing to show yet: not the page, and not a message that might turn out wrong.
  if (data === null) {
    if (!error) return null;
    return (
      <Screen>
        <View style={styles.problem}>
          <Text variant="title" accessibilityRole="header">
            We could not open this page.
          </Text>
          <Button label="Try again" variant="secondary" loading={loading} onPress={reload} />
          <Button label="Back" variant="ghost" onPress={close} />
        </View>
      </Screen>
    );
  }

  if (data.status === 'missing') {
    return (
      <Screen>
        <View style={styles.problem}>
          <Text variant="title" accessibilityRole="header">
            We couldn't find this person.
          </Text>
          <Button label="Back" onPress={close} />
        </View>
      </Screen>
    );
  }

  return (
    <MemberDashboard data={data} refreshFailed={error} refreshing={loading} onRetry={reload} onBack={close} />
  );
}

const styles = StyleSheet.create({
  problem: { gap: tokens.space[3] },
});
