import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FileText } from 'lucide-react-native';

import { deleteCheckin } from '../db/checkins';
import { useDb } from '../db/DbProvider';
import type { Light } from '../domain/types';
import { exportMemberReport, EXPORT_FAILED } from '../export/exportMemberReport';
import { EXPORT_FOR_DOCTOR } from '../result/resultCopy';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { useFocusLoad } from '../ui/useFocusLoad';
import { ColourFilter } from './ColourFilter';
import { DeleteCheckinSheet } from './DeleteCheckinSheet';
import {
  DELETE_FAILED,
  DELETED_TOAST,
  HISTORY_TITLE,
  LOAD_FAILED,
  NONE_YET,
  NONE_YET_HINT,
} from './historyCopy';
import { HistoryRow } from './HistoryRow';
import { loadHistory } from './loadHistory';
import { MemberFilter } from './MemberFilter';
import { UnlockRow } from './UnlockRow';

/** A link to this tab. A new object means a new link, even one that names the same person as before. */
export type HistoryLink = {
  /** Whose check-ins the link is for. Everyone when it names no one. */
  memberId: string | undefined;
};

type HistoryScreenProps = {
  link: HistoryLink;
};

/**
 * "Your health story.": every check-in, newest first, narrowed by person and by colour. The free
 * plan sees the newest ten; with one person chosen, their PDF can be made for a doctor. The list is
 * read again each time the tab comes back into view.
 */
export function HistoryScreen({ link }: HistoryScreenProps) {
  const db = useDb();
  const toast = useToast();

  const [memberId, setMemberId] = useState<string | undefined>(link.memberId);
  const [light, setLight] = useState<Light | undefined>(undefined);
  const [exporting, setExporting] = useState(false);
  const exportRunning = useRef(false);
  // The check-in the delete sheet is open for, if any.
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // The tab stays open between visits, so each new link (the result screen's "Export for your
  // doctor") has to move it to that person. It goes by the link, not by the member id in it: a
  // second link naming the same person must still bring the filter back to them after the person
  // has changed it by hand.
  useEffect(() => setMemberId(link.memberId), [link]);

  const { data, error, reload } = useFocusLoad(
    () => loadHistory(db, { memberId, light }),
    [db, memberId, light],
  );

  const selectedMember = data?.members.find((member) => member.id === data.selectedId);
  const now = new Date();

  async function exportReport() {
    if (!selectedMember || exportRunning.current) return;
    exportRunning.current = true;
    setExporting(true);
    try {
      // It never throws: false means the PDF could not be made or shared.
      if (!(await exportMemberReport(db, selectedMember.id))) toast.show(EXPORT_FAILED);
    } finally {
      exportRunning.current = false;
      setExporting(false);
    }
  }

  function askToDelete(id: string) {
    setDeleteError(null);
    setDeletingId(id);
  }

  async function confirmDelete() {
    if (deletingId === null || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteCheckin(db, deletingId);
    } catch {
      setDeleteError(DELETE_FAILED);
      return;
    } finally {
      setDeleting(false);
    }
    setDeletingId(null);
    reload();
    toast.show(DELETED_TOAST);
  }

  return (
    <Screen scroll title={HISTORY_TITLE} edges={['top', 'left', 'right']}>
      {data === null ? (
        error ? (
          <View style={styles.problem}>
            <Text>{LOAD_FAILED}</Text>
            <Button label="Try again" variant="secondary" onPress={reload} />
          </View>
        ) : null
      ) : (
        <View style={styles.page}>
          <MemberFilter
            members={data.members}
            selectedId={data.selectedId}
            onSelect={(id) => setMemberId(id ?? undefined)}
          />
          <ColourFilter light={light} onSelect={setLight} />

          {selectedMember ? (
            <Button
              label={EXPORT_FOR_DOCTOR}
              variant="secondary"
              icon={FileText}
              loading={exporting}
              onPress={() => void exportReport()}
            />
          ) : null}

          {data.items.length === 0 ? (
            <Card style={styles.none}>
              <Text variant="label">{NONE_YET}</Text>
              <Text muted>{NONE_YET_HINT}</Text>
            </Card>
          ) : (
            <View style={styles.list}>
              {data.items.map((item) => (
                <HistoryRow
                  key={item.checkin.id}
                  item={item}
                  now={now}
                  onLongPress={() => askToDelete(item.checkin.id)}
                />
              ))}
            </View>
          )}

          {data.locked ? <UnlockRow /> : null}
        </View>
      )}
      <DeleteCheckinSheet
        visible={deletingId !== null}
        busy={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeletingId(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: tokens.space[3] },
  list: { gap: tokens.space[2] },
  none: { gap: tokens.space[0] },
  problem: { gap: tokens.space[3] },
});
