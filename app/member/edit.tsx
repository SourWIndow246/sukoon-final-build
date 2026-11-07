import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useDb } from '../../src/db/DbProvider';
import { getMember, listMembers } from '../../src/db/members';
import type { Member } from '../../src/domain/types';
import { MemberEditor } from '../../src/member/MemberEditor';
import { tokens } from '../../src/theme/tokens';
import { Button } from '../../src/ui/Button';
import { Screen } from '../../src/ui/Screen';
import { Text } from '../../src/ui/Text';

type Opening =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'missing' }
  | { status: 'ready'; existing: Member | null; members: Member[] };

const LOADING: Opening = { status: 'loading' };

// Opens as a modal over the Family screen. With an `id` it edits that person; without one it adds
// somebody new. There is no limit on how many.
export default function EditMember() {
  const db = useDb();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const param = Array.isArray(params.id) ? params.id[0] : params.id;
  const id = param === undefined || param === '' ? undefined : param;

  const [opening, setOpening] = useState<Opening>(LOADING);
  // Bumped by "Try again" to read everything once more.
  const [attempt, setAttempt] = useState(0);

  // Normally there is a screen underneath to return to; a link straight to the editor has none.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'));

  useEffect(() => {
    let live = true;
    setOpening(LOADING);

    async function open() {
      try {
        const members = await listMembers(db);
        const existing = id === undefined ? null : await getMember(db, id);
        if (!live) return;

        if (id !== undefined && existing === null) setOpening({ status: 'missing' });
        else setOpening({ status: 'ready', existing, members });
      } catch {
        if (live) setOpening({ status: 'failed' });
      }
    }
    void open();

    return () => {
      live = false;
    };
  }, [db, id, attempt]);

  switch (opening.status) {
    // Nothing to show yet: not the form, and not a message that might turn out wrong.
    case 'loading':
      return null;
    case 'missing':
      return (
        <Screen>
          <View style={styles.problem}>
            <Text variant="title">We couldn't find this person.</Text>
            <Button label="Back" onPress={close} />
          </View>
        </Screen>
      );
    case 'failed':
      return (
        <Screen>
          <View style={styles.problem}>
            <Text variant="title">We could not open this page.</Text>
            <Button label="Try again" variant="secondary" onPress={() => setAttempt((n) => n + 1)} />
            <Button label="Back" variant="ghost" onPress={close} />
          </View>
        </Screen>
      );
    case 'ready':
      return <MemberEditor existing={opening.existing} members={opening.members} onClose={close} />;
  }
}

const styles = StyleSheet.create({
  problem: { gap: tokens.space[3] },
});
