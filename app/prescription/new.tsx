import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useDb } from '../../src/db/DbProvider';
import { listMembers } from '../../src/db/members';
import { livingMembers } from '../../src/domain/family';
import { NO_MEMBERS } from '../../src/prescriptions/prescriptionCopy';
import { PrescriptionForm } from '../../src/prescriptions/PrescriptionForm';
import { tokens } from '../../src/theme/tokens';
import { Button } from '../../src/ui/Button';
import { Screen } from '../../src/ui/Screen';
import { Text } from '../../src/ui/Text';
import { useFocusLoad } from '../../src/ui/useFocusLoad';

// Opens as a modal over the Care chat tab. A `memberId` in the link chooses who it is for.
export default function NewPrescription() {
  const db = useDb();
  const router = useRouter();
  const params = useLocalSearchParams<{ memberId?: string | string[] }>();
  const memberId = Array.isArray(params.memberId) ? params.memberId[0] : params.memberId;
  const { data: members, error, reload } = useFocusLoad(async () => livingMembers(await listMembers(db)), [db]);

  // Normally there is a screen underneath to return to; a link straight to the form has none.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/chat'));

  // Nothing to show yet: not the form, and not a message that might turn out wrong.
  if (members === null && !error) return null;

  if (members === null) {
    return (
      <Screen>
        <View style={styles.problem}>
          <Text variant="title">We could not open this page.</Text>
          <Button label="Try again" variant="secondary" onPress={reload} />
          <Button label="Back" variant="ghost" onPress={close} />
        </View>
      </Screen>
    );
  }

  if (members.length === 0) {
    return (
      <Screen>
        <View style={styles.problem}>
          <Text variant="title">{NO_MEMBERS}</Text>
          <Button label="Back" onPress={close} />
        </View>
      </Screen>
    );
  }

  return <PrescriptionForm initialMemberId={memberId} members={members} onClose={close} />;
}

const styles = StyleSheet.create({
  problem: { gap: tokens.space[3] },
});
