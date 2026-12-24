import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useDb } from '../../src/db/DbProvider';
import { useLang } from '../../src/i18n';
import { BackBar, MemberDashboard } from '../../src/member/dashboard/MemberDashboard';
import { loadDashboard } from '../../src/member/dashboard/loadDashboard';
import { personCopy } from '../../src/member/dashboard/personCopy';
import { tokens } from '../../src/theme/tokens';
import { Button } from '../../src/ui/Button';
import { RetryIcon } from '../../src/ui/icons';
import { Screen } from '../../src/ui/Screen';
import { Text } from '../../src/ui/Text';
import { useFocusLoad } from '../../src/ui/useFocusLoad';
import { useOpenOnce } from '../../src/ui/useOpenOnce';

// One person's page. It reads again every time it comes back into view, so what was changed in the
// form shows on return.
export default function MemberPage() {
  const db = useDb();
  const router = useRouter();
  const once = useOpenOnce();
  const lang = useLang();
  const words = personCopy(lang);
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = (Array.isArray(params.id) ? params.id[0] : params.id) ?? '';

  const { data, error, loading, reload } = useFocusLoad(() => loadDashboard(db, id), [db, id]);

  // Normally there is a screen underneath to return to; a link straight to a person has none.
  const close = () => once(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family')));

  if (data !== null && data.status === 'found') {
    return <MemberDashboard data={data} refreshFailed={error} refreshing={loading} onRetry={reload} onBack={close} />;
  }

  const failed = data === null && error;
  return (
    <Screen scroll>
      {/* The way back is there while the page is still being read, and nothing that might turn out wrong. */}
      <BackBar lang={lang} onBack={close} />
      {data === null && !error ? null : (
        <View style={styles.problem}>
          <Text variant="title" accessibilityRole="header">
            {failed ? words.failed : words.missing}
          </Text>
          {failed ? <Button label={words.retry} icon={RetryIcon} loading={loading} onPress={reload} /> : null}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  problem: { gap: tokens.space[3], paddingTop: tokens.space[4] },
});
