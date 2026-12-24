import { useMemo } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';

import { FaceBranch, perBranch } from '../../src/chat/FaceBranch';
import {
  addPrescription,
  addPrescriptionHint,
  addSomeone,
  addSomeoneYouLookAfter,
  familyDidNotOpen,
  nobodyYet,
  nobodyYetBody,
  startsAChat,
  tapAFace,
  thenSukoonAsks,
  tryAgain,
  whoIsUnwell,
} from '../../src/chat/chatCopy';
import { useDb } from '../../src/db/DbProvider';
import { listMembers } from '../../src/db/members';
import { livingMembers } from '../../src/domain/family';
import type { Member } from '../../src/domain/types';
import { useLang } from '../../src/i18n';
import { useTheme } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { Branch, BRANCH_LINE, Foliage, LogoLantern } from '../../src/ui/art';
import { Button } from '../../src/ui/Button';
import { FaceTile } from '../../src/ui/FaceTile';
import { AddPersonIcon, PrescriptionAddIcon, RetryIcon } from '../../src/ui/icons';
import { Screen } from '../../src/ui/Screen';
import { Text } from '../../src/ui/Text';
import { useFocusLoad } from '../../src/ui/useFocusLoad';
import { useOpenOnce } from '../../src/ui/useOpenOnce';

/** The leaves overhead, and how far the heading stands below the first of them. */
const CROWN = tokens.touch * 2.5;
const UNDER_CROWN = tokens.touch;

/**
 * Nobody to ask about: one warm lantern on a branch, and the way to add someone. A family whose saved
 * members have all died is not told that nobody was added.
 */
function Nobody({ first, onAdd }: { first: boolean; onAdd: () => void }) {
  const lang = useLang();
  const { largeText } = useTheme();
  const { width } = useWindowDimensions();
  return (
    <View style={styles.nobody} testID="chat-empty">
      {largeText ? null : (
        <View style={styles.lantern}>
          <View style={styles.lanternBranch}>
            <Branch width={width} seed={5} />
          </View>
          <LogoLantern size={tokens.touch * 2} cord={tokens.space[4]} />
        </View>
      )}
      <Text variant="title">{first ? nobodyYet(lang) : addSomeoneYouLookAfter(lang)}</Text>
      <Text>{first ? nobodyYetBody(lang) : thenSukoonAsks(lang)}</Text>
      <Button label={addSomeone(lang)} icon={AddPersonIcon} size="large" onPress={onAdd} />
    </View>
  );
}

/** The Care chat tab: who is unwell? One tap on a face opens a care chat about them. */
export default function Chat() {
  const db = useDb();
  const router = useRouter();
  const once = useOpenOnce();
  const lang = useLang();
  const { largeText } = useTheme();
  const { width } = useWindowDimensions();
  const { data: family, error, reload } = useFocusLoad(() => listMembers(db), [db]);

  // With large text each person has the whole width, with the face beside the words.
  const places = largeText ? 1 : perBranch(width);
  const rows = useMemo(() => {
    const all = livingMembers(family ?? []);
    return Array.from({ length: Math.ceil(all.length / places) }, (_, row) => all.slice(row * places, (row + 1) * places));
  }, [family, places]);
  const open = (member: Member) => once(() => router.push(`/chat/${encodeURIComponent(member.id)}`));

  return (
    <Screen edges={['top', 'left', 'right']} backdrop={<Foliage variant="crown" width={width} height={CROWN} />}>
      <FlatList
        data={rows}
        key={places}
        keyExtractor={(row) => row[0].id}
        renderItem={({ item, index }) =>
          largeText ? (
            <FaceTile member={item[0]} index={index} hint={startsAChat(lang)} onPress={() => open(item[0])} />
          ) : (
            <FaceBranch members={item} places={places} from={index * places} onOpen={open} />
          )
        }
        style={styles.list}
        contentContainerStyle={[styles.content, largeText ? styles.close : styles.apart]}
        ListHeaderComponent={
          <View style={[styles.header, largeText ? null : styles.underCrown]}>
            <Text variant="display" accessibilityRole="header">
              {whoIsUnwell(lang)}
            </Text>
            {rows.length === 0 ? null : <Text muted>{tapAFace(lang)}</Text>}
          </View>
        }
        ListEmptyComponent={
          family !== null ? (
            <Nobody first={family.length === 0} onAdd={() => once(() => router.push('/member/edit'))} />
          ) : error ? (
            <View style={styles.problem}>
              <Text>{familyDidNotOpen(lang)}</Text>
              <Button label={tryAgain(lang)} icon={RetryIcon} variant="secondary" onPress={reload} />
            </View>
          ) : undefined
        }
        ListFooterComponent={
          rows.length === 0 ? undefined : (
            <View style={styles.prescription}>
              <Button
                label={addPrescription(lang)}
                icon={PrescriptionAddIcon}
                variant="secondary"
                onPress={() => once(() => router.push('/prescription/new'))}
              />
              <Text variant="caption" muted style={styles.centred}>
                {addPrescriptionHint(lang)}
              </Text>
            </View>
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The list reaches both edges of the screen, so the branches can.
  list: { flex: 1, marginHorizontal: -tokens.space[3] },
  // The tab bar lies over the last of the page.
  content: { paddingHorizontal: tokens.space[3], paddingBottom: tokens.space[5] },
  apart: { gap: tokens.space[4] },
  close: { gap: tokens.space[2] },
  header: { gap: tokens.space[0] },
  underCrown: { paddingTop: UNDER_CROWN },
  nobody: { gap: tokens.space[2] },
  lantern: { alignItems: 'center', paddingTop: BRANCH_LINE, marginBottom: tokens.space[4] },
  lanternBranch: { position: 'absolute', top: 0, left: -tokens.space[3] },
  prescription: { gap: tokens.space[1] },
  centred: { textAlign: 'center' },
  problem: { gap: tokens.space[2] },
});
