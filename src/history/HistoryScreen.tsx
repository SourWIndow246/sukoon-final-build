import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { deleteCheckin } from '../db/checkins';
import { useDb } from '../db/DbProvider';
import { lightLabel } from '../domain/lightWords';
import type { Light } from '../domain/types';
import { exportFailed, exportMemberReport } from '../export/exportMemberReport';
import { useLang } from '../i18n';
import { shareWithDoctor, tryAgain } from '../result/resultCopy';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Branch, BRANCH_HEIGHT, BRANCH_LINE, Foliage, LanternRow } from '../ui/art';
import { Button } from '../ui/Button';
import { ChatIcon, DoctorPageIcon, RetryIcon } from '../ui/icons';
import { EASE_IN_OUT } from '../ui/motion';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { useOpenOnce } from '../ui/useOpenOnce';
import { useReduceMotion } from '../ui/useReduceMotion';
import { ColourFilter } from './ColourFilter';
import { DayHeading } from './DayHeading';
import { DeleteCheckinSheet } from './DeleteCheckinSheet';
import { HistoryRow } from './HistoryRow';
import { MemberFilter } from './MemberFilter';
import {
  deletedToast,
  deleteFailed,
  filterLine,
  historyFailed,
  historyTitle,
  holdHint,
  noneYet,
  noneYetHint,
  nothingMatches,
  nothingMatchesHint,
  olderCheckins,
  olderFailed as olderFailedWords,
  showAll,
  startChat,
} from './historyCopy';
import { historyRows, type HistoryEntry } from './historyRows';
import type { HistoryItem } from './loadHistory';
import { useHistory } from './useHistory';

/** A link to this tab. A new object means a new link, even one that names the same person as before. */
export type HistoryLink = {
  /** Whose check-ins the link is for. Everyone when it names no one. */
  memberId: string | undefined;
};

type HistoryScreenProps = {
  link: HistoryLink;
};

/** How far down the leaves behind the title reach, in dp. */
const LEAVES = tokens.touch * 3;
// Rows drawn at once: a little more than a tall phone shows.
const FIRST_ROWS = 12;
/** How the rows below a deleted one move up. */
const CLOSE_UP = LinearTransition.duration(tokens.motion.base).easing(EASE_IN_OUT);

/** By then they have, and the list has been read again. */
const CLOSED_UP_MS = tokens.motion.base * 2;

const keyOf = (entry: HistoryEntry) => entry.key;

/**
 * "Your health story.": every check-in, newest first, day by day along a vine, narrowed by person and by
 * light. With one person chosen, their PDF can be made for a doctor. The list is read again each time the
 * tab comes back into view, and older check-ins are read as the person gets to them.
 */
export function HistoryScreen({ link }: HistoryScreenProps) {
  const db = useDb();
  const lang = useLang();
  const toast = useToast();
  const router = useRouter();
  const once = useOpenOnce();
  const reduced = useReduceMotion();
  const { largeText } = useTheme();
  const { width } = useWindowDimensions();

  const [memberId, setMemberId] = useState<string | undefined>(link.memberId);
  const [light, setLight] = useState<Light | undefined>(undefined);
  const [exporting, setExporting] = useState(false);
  const exportRunning = useRef(false);
  // The check-in the delete sheet is open for, if any.
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Rows move only to close the gap a deleted one leaves, never when a filter is chosen or the list is read again.
  const [closingUp, setClosingUp] = useState(false);
  // Off the list as soon as they are deleted, even if the list cannot be read again.
  const [gone, setGone] = useState<readonly string[]>([]);
  useEffect(() => {
    if (gone.length === 0) return;
    const settled = setTimeout(() => setClosingUp(false), CLOSED_UP_MS);
    return () => clearTimeout(settled);
  }, [gone]);
  useFocusEffect(useCallback(() => () => setClosingUp(false), []));

  // The tab stays open between visits, so each new link has to move it to that person. It goes by the
  // link, not by the member id in it: a second link naming the same person must still bring the filter
  // back to them after the person has changed it by hand.
  useEffect(() => setMemberId(link.memberId), [link]);

  const { data, error, loading, reload, loadOlder, loadingOlder, olderFailed } = useHistory({ memberId, light });

  // The chip answers the tap at once.
  const chosen = data?.members.find((member) => member.id === memberId);
  // The last read failed and what is held is for another choice: under this one those rows would be wrong.
  const unread = error && data !== null && (data.selectedId !== (chosen?.id ?? null) || data.light !== (light ?? null));

  const rows = useMemo(() => {
    if (data === null || unread) return [];
    const items = data.items.filter(({ checkin }) => !gone.includes(checkin.id));
    return historyRows(items, data.readAt, lang, data.next === null);
  }, [data, unread, gone, lang]);

  const choose = (person: string | undefined, colour: Light | undefined) => {
    setClosingUp(false);
    setMemberId(person);
    setLight(colour);
  };
  const clear = () => choose(undefined, undefined);

  const open = useCallback(
    ({ checkin, member }: HistoryItem) =>
      once(() => {
        const id = encodeURIComponent(checkin.id);
        // An unfinished one opens its own chat, not whichever of that person's was left last.
        if (checkin.light === null) router.push(`/chat/${encodeURIComponent(member.id)}?checkin=${id}`);
        else router.push(`/result/${id}?from=history`);
      }),
    [once, router],
  );

  const askToDelete = useCallback((id: string) => {
    setDeleteError(null);
    setDeletingId(id);
  }, []);

  async function confirmDelete() {
    if (deletingId === null || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    // Before the row goes, so the ones below it already know how to move.
    setClosingUp(true);
    try {
      await deleteCheckin(db, deletingId);
    } catch {
      setClosingUp(false);
      setDeleteError(deleteFailed(lang));
      return;
    } finally {
      setDeleting(false);
    }
    setDeletingId(null);
    setGone((ids) => [...ids, deletingId]);
    reload();
    toast.show(deletedToast(lang), 'success');
  }

  const readAt = data?.readAt;
  const renderRow = useCallback(
    ({ item: entry }: { item: HistoryEntry }) =>
      entry.kind === 'day' ? (
        <DayHeading title={entry.title} note={entry.note} />
      ) : (
        <HistoryRow
          item={entry.item}
          now={readAt ?? new Date()}
          lang={lang}
          bend={entry.bend}
          last={entry.last}
          onOpen={open}
          onDelete={askToDelete}
        />
      ),
    [readAt, lang, open, askToDelete],
  );

  const title = (
    <Text variant="display" accessibilityRole="header">
      {historyTitle(lang)}
    </Text>
  );

  const failed = error ? (
    <>
      <Text accessibilityLiveRegion="polite">{historyFailed(lang)}</Text>
      <Button label={tryAgain(lang)} variant="secondary" icon={RetryIcon} loading={loading} onPress={reload} />
    </>
  ) : null;

  if (data === null) {
    return (
      <Screen scroll edges={EDGES} backdrop={<Foliage variant="quiet" width={width} height={LEAVES} />}>
        <View style={styles.header}>
          {title}
          {failed}
        </View>
      </Screen>
    );
  }

  // The button names the person whose list is on the screen, never the one just tapped.
  const selectedMember = unread ? undefined : data.members.find((member) => member.id === data.selectedId);
  // The same goes for the line, unless there is no list: then it says what could not be read.
  const about = unread ? { member: chosen, light: light ?? null } : { member: selectedMember, light: data.light };
  const narrowed = filterLine(about.member?.name ?? null, about.light === null ? null : lightLabel(about.light, lang), lang);
  const empty = rows.length === 0;

  async function exportReport() {
    if (!selectedMember || exportRunning.current) return;
    exportRunning.current = true;
    setExporting(true);
    try {
      // It never throws: false means the PDF could not be made or shared.
      if (!(await exportMemberReport(db, selectedMember.id, new Date(), lang))) toast.show(exportFailed(lang), 'error');
    } finally {
      exportRunning.current = false;
      setExporting(false);
    }
  }

  const header = (
    <View style={styles.header}>
      {title}
      {/* Nothing to choose from before there is anything at all. */}
      {empty && narrowed === null && !error ? null : (
        <>
          <MemberFilter members={data.members} selectedId={chosen?.id ?? null} lang={lang} onSelect={(id) => choose(id ?? undefined, light)} />
          <ColourFilter light={light} lang={lang} onSelect={(next) => choose(memberId, next)} />
        </>
      )}
      {narrowed === null ? null : (
        <View style={largeText ? styles.narrowedStacked : styles.narrowed}>
          <Text variant="label" accessibilityLiveRegion="polite" style={largeText ? null : styles.fill} testID="history-filter-line">
            {narrowed}
          </Text>
          {empty && !error ? null : <Button label={showAll(lang)} variant="ghost" onPress={clear} style={styles.clear} />}
        </View>
      )}
      {failed}
      {selectedMember ? (
        <Button
          label={shareWithDoctor(lang)}
          variant="secondary"
          icon={DoctorPageIcon}
          loading={exporting}
          onPress={() => void exportReport()}
        />
      ) : null}
      {largeText || empty ? null : (
        <View style={styles.branch}>
          <Branch width={width} seed={3} />
        </View>
      )}
    </View>
  );

  const nothing =
    narrowed === null ? (
      <View style={styles.nothing}>
        <LanternRow light={null} lang={lang} compact decorative />
        <Text variant="title" style={styles.centred}>
          {noneYet(lang)}
        </Text>
        <Text muted style={styles.centred}>
          {noneYetHint(lang)}
        </Text>
        <Button label={startChat(lang)} icon={ChatIcon} onPress={() => once(() => router.navigate('/(tabs)/chat'))} />
      </View>
    ) : (
      <View style={styles.nothing}>
        <Text variant="title" style={styles.centred}>
          {nothingMatches(lang)}
        </Text>
        <Text muted style={styles.centred}>
          {nothingMatchesHint(lang)}
        </Text>
        <Button label={showAll(lang)} onPress={clear} />
      </View>
    );

  const footer = empty ? undefined : (
    <View style={styles.footer}>
      {olderFailed ? <Text accessibilityLiveRegion="polite">{olderFailedWords(lang)}</Text> : null}
      {data.next === null ? null : (
        <Button
          label={olderFailed ? tryAgain(lang) : olderCheckins(lang)}
          icon={olderFailed ? RetryIcon : undefined}
          variant="secondary"
          loading={loadingOlder}
          onPress={loadOlder}
        />
      )}
      <Text variant="caption" muted>
        {holdHint(lang)}
      </Text>
    </View>
  );

  return (
    <Screen edges={EDGES} backdrop={<Foliage variant="quiet" width={width} height={LEAVES} />}>
      <Animated.FlatList
        data={rows}
        renderItem={renderRow}
        keyExtractor={keyOf}
        ListHeaderComponent={header}
        // Nobody knows that there is nothing when it could not be read.
        ListEmptyComponent={error ? undefined : nothing}
        ListFooterComponent={footer}
        initialNumToRender={FIRST_ROWS}
        maxToRenderPerBatch={FIRST_ROWS}
        windowSize={7}
        onEndReached={olderFailed || unread ? undefined : loadOlder}
        onEndReachedThreshold={1}
        itemLayoutAnimation={closingUp && !reduced ? CLOSE_UP : undefined}
        keyboardShouldPersistTaps="handled"
        style={styles.list}
        contentContainerStyle={styles.page}
        testID="history-list"
      />
      <DeleteCheckinSheet
        visible={deletingId !== null}
        lang={lang}
        busy={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeletingId(null)}
      />
    </Screen>
  );
}

const EDGES = ['top', 'left', 'right'] as const;

const styles = StyleSheet.create({
  // Out to the edges of the screen; the margin is inside, so nothing is cut off as it slides.
  list: { flex: 1, marginHorizontal: -tokens.space[3] },
  // The tab bar's branch reaches a little way over the end of the list.
  page: { flexGrow: 1, paddingHorizontal: tokens.space[3], paddingBottom: tokens.space[5] },
  header: { gap: tokens.space[3] },
  narrowed: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  narrowedStacked: { alignItems: 'flex-start', gap: tokens.space[0] },
  fill: { flex: 1 },
  clear: { paddingHorizontal: tokens.space[2] },
  // The vine starts at the wood, so the first row comes up under it.
  branch: { marginHorizontal: -tokens.space[3], marginBottom: BRANCH_LINE - BRANCH_HEIGHT },
  nothing: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: tokens.space[2], paddingVertical: tokens.space[5] },
  centred: { textAlign: 'center' },
  footer: { gap: tokens.space[2], paddingTop: tokens.space[4] },
});
