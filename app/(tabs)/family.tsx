import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useFocusEffect, useRouter } from 'expo-router';
import { Network, Pencil, Trash2, UserPlus } from 'lucide-react-native';

import type { Db } from '../../src/db/Db';
import { useDb } from '../../src/db/DbProvider';
import { listMembers, removeMember } from '../../src/db/members';
import { getSetting } from '../../src/db/settings';
import { FREE_MEMBER_LIMIT, canAddMember, isPlusSetting, placesLeft } from '../../src/domain/plan';
import type { Member } from '../../src/domain/types';
import { OPEN_TREE } from '../../src/family/treeCopy';
import { tokens } from '../../src/theme/tokens';
import { Button } from '../../src/ui/Button';
import { FaceAvatar } from '../../src/ui/FaceAvatar';
import { AddTile, FaceTile } from '../../src/ui/FaceTile';
import { useRiseIn } from '../../src/ui/motion';
import { Screen } from '../../src/ui/Screen';
import { Sheet } from '../../src/ui/Sheet';
import { Text } from '../../src/ui/Text';
import { deletePhotos } from '../../src/prescriptions/photos';
import { useToast } from '../../src/ui/Toast';

type FamilyData = { members: Member[]; plus: boolean };

async function loadFamily(db: Db): Promise<FamilyData> {
  const members = await listMembers(db);
  const plus = isPlusSetting(await getSetting(db, 'plus'));
  return { members, plus };
}

const SMALL_FACE = tokens.touch * 1.5;
const BIG_FACE = tokens.touch * 2;

/** First run: no pre-filled family, just one big invitation. */
function EmptyFamily({ onAdd }: { onAdd: () => void }) {
  const rise = useRiseIn(0);

  return (
    <Animated.View style={[styles.empty, rise]} testID="family-empty">
      <View style={styles.faces}>
        <FaceAvatar face={7} size={SMALL_FACE} />
        <FaceAvatar face={2} size={BIG_FACE} />
        <FaceAvatar face={0} size={SMALL_FACE} />
      </View>
      <Text style={styles.centred}>Add the people you look after. Their health story stays on this phone.</Text>
      <Button label="Add your first family member" icon={UserPlus} onPress={onAdd} style={styles.emptyButton} />
    </Animated.View>
  );
}

/** Who is not feeling well today? A grid of big faces, one tap to open a person. */
export default function Family() {
  const db = useDb();
  const router = useRouter();
  const toast = useToast();

  const [data, setData] = useState<FamilyData | null>(null);
  const [failed, setFailed] = useState(false);

  // The Edit / Remove sheet. The person stays set while the sheet slides away.
  const [target, setTarget] = useState<Member | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const load = useCallback(
    async (isCurrent: () => boolean = () => true) => {
      try {
        const next = await loadFamily(db);
        if (!isCurrent()) return;
        setData(next);
        setFailed(false);
      } catch {
        if (isCurrent()) setFailed(true);
      }
    },
    [db],
  );

  // Read again every time this screen comes back into view, so someone added in the editor, or
  // Plus switched on in the paywall, shows on return.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      void load(() => live);
      return () => {
        live = false;
      };
    }, [load]),
  );

  function addMember() {
    const members = data?.members ?? [];
    router.push(canAddMember(members.length, data?.plus ?? false) ? '/member/edit' : '/paywall');
  }

  function openActions(member: Member) {
    setTarget(member);
    setConfirming(false);
    setRemoveError(null);
    setSheetOpen(true);
  }

  function editTarget() {
    if (!target) return;
    setSheetOpen(false);
    router.push(`/member/edit?id=${encodeURIComponent(target.id)}`);
  }

  async function removeTarget() {
    if (!target || removing) return;
    setRemoving(true);
    setRemoveError(null);
    let photos: string[];
    try {
      photos = await removeMember(db, target.id);
    } catch {
      // Shown in the sheet itself: a toast would sit behind it.
      setRemoveError(`Could not remove ${target.name}. Please try again.`);
      setRemoving(false);
      return;
    }
    setRemoving(false);
    setSheetOpen(false);
    // Their prescription photos have no one to belong to now.
    deletePhotos(photos);
    // Drop them from what is showing, rather than reading the list again and risking a stale grid.
    setData((current) =>
      current && { ...current, members: current.members.filter((member) => member.id !== target.id) },
    );
    toast.show(`${target.name} removed`);
  }

  const members = data?.members ?? [];
  const left = placesLeft(members.length, data?.plus ?? false);
  const addCaption = left === null ? 'No limit with Plus' : `${left} of ${FREE_MEMBER_LIMIT} free places left`;

  return (
    <Screen scroll edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text variant="display" accessibilityRole="header">
          Who is not feeling well today?
        </Text>
        <Text muted>Aaj kiski tabiyat theek nahi?</Text>
      </View>

      {data === null ? (
        failed ? (
          <View style={styles.problem}>
            <Text>We could not open your family list.</Text>
            <Button label="Try again" variant="secondary" onPress={() => void load()} />
          </View>
        ) : null
      ) : members.length === 0 ? (
        <EmptyFamily onAdd={addMember} />
      ) : (
        <View style={styles.grid}>
          {members.map((member, index) => (
            <View key={member.id} style={styles.cell}>
              <FaceTile
                member={member}
                index={index}
                onPress={() => router.push(`/member/${encodeURIComponent(member.id)}`)}
                onLongPress={() => openActions(member)}
              />
            </View>
          ))}
          <View style={styles.cell}>
            <AddTile label="Add a family member" caption={addCaption} index={members.length} onPress={addMember} />
          </View>
          {/* An odd tile out would stretch across the row; an empty cell keeps it tile-sized. */}
          {(members.length + 1) % 2 === 1 ? <View style={styles.cell} /> : null}
        </View>
      )}
      {members.length > 0 ? (
        <Button label={OPEN_TREE} icon={Network} variant="secondary" onPress={() => router.push('/family-tree')} />
      ) : null}

      <Sheet visible={sheetOpen} onClose={() => setSheetOpen(false)}>
        {target ? (
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <FaceAvatar face={target.face} size={tokens.touch} />
              <Text variant="title" numberOfLines={1} style={styles.sheetName}>
                {target.name}
              </Text>
            </View>
            {confirming ? (
              <>
                <Text variant="label">{`Remove ${target.name}? Their check-ins and records will be deleted.`}</Text>
                {removeError ? <Text accessibilityLiveRegion="polite">{removeError}</Text> : null}
                <Button label="Yes, remove" variant="danger" loading={removing} onPress={() => void removeTarget()} />
                <Button label="No, go back" variant="secondary" onPress={() => setConfirming(false)} />
              </>
            ) : (
              <>
                <Button label="Edit" icon={Pencil} variant="secondary" onPress={editTarget} />
                <Button label="Remove" icon={Trash2} variant="danger" onPress={() => setConfirming(true)} />
              </>
            )}
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: tokens.space[1], marginBottom: tokens.space[4] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] },
  // Two to a row: each takes just under half, then grows to share what the gap leaves.
  cell: { flexBasis: '45%', flexGrow: 1 },
  empty: { alignItems: 'center', gap: tokens.space[3], paddingTop: tokens.space[4] },
  faces: { flexDirection: 'row', alignItems: 'flex-end', gap: tokens.space[2] },
  centred: { textAlign: 'center' },
  emptyButton: { alignSelf: 'stretch' },
  problem: { gap: tokens.space[3] },
  sheet: { gap: tokens.space[2] },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2], marginBottom: tokens.space[1] },
  sheetName: { flex: 1 },
});
