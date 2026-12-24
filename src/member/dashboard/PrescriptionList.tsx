import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import type { Prescription } from '../../db/prescriptions';
import { formatDay } from '../../domain/dateText';
import type { Lang, Member } from '../../domain/types';
import { prescriptionCopy } from '../../prescriptions/prescriptionCopy';
import { useTheme } from '../../theme/ThemeProvider';
import { leafCorner, tokens } from '../../theme/tokens';
import { Button } from '../../ui/Button';
import { CameraIcon, ForwardIcon, PrescriptionAddIcon, PrescriptionIcon } from '../../ui/icons';
import { PressableScale } from '../../ui/PressableScale';
import { Text } from '../../ui/Text';
import { useOpenOnce } from '../../ui/useOpenOnce';

/** How many show before "Show all". */
const FIRST = 3;
const TILE = tokens.touch + tokens.space[1];

/**
 * One prescription in short. Its photo is only read when it is opened: a full-size photo for every row
 * made the page stall, and every prescription looks alike at this size.
 */
function PrescriptionRow({ prescription, divided, lang }: { prescription: Prescription; divided: boolean; lang: Lang }) {
  const { c, icon, largeText } = useTheme();
  const router = useRouter();
  const once = useOpenOnce();
  const words = prescriptionCopy(lang);
  const { id, visitDate, medicines, photoPath } = prescription;
  const [day, doctor, notes] = [formatDay(visitDate, lang), prescription.doctor.trim(), prescription.notes.trim()];
  const listed = medicines.join(', ');

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={[words.rowName(day), doctor, listed, notes, photoPath === null ? '' : words.withPhoto]
        .filter((part) => part !== '')
        .join(', ')}
      accessibilityHint={words.opens}
      onPress={() => once(() => router.push(`/prescription/${encodeURIComponent(id)}`))}
      style={[largeText ? styles.stacked : styles.row, divided && [styles.divided, { borderColor: c.line }]]}
      testID="prescription-row"
    >
      <View style={[styles.tile, { backgroundColor: c.raised }]}>
        <PrescriptionIcon color={c.accent} size={icon.tab} />
      </View>
      <View style={largeText ? null : styles.words}>
        <Text variant="label">{day}</Text>
        {doctor === '' ? null : <Text>{doctor}</Text>}
        {listed === '' ? null : (
          <Text muted numberOfLines={2}>
            {listed}
          </Text>
        )}
        {notes === '' ? null : (
          <Text variant="caption" muted numberOfLines={1}>
            {notes}
          </Text>
        )}
        {photoPath === null ? null : (
          <View style={styles.photo}>
            <CameraIcon color={c.textMuted} size={icon.small} />
            <Text variant="caption" muted>
              {words.withPhoto}
            </Text>
          </View>
        )}
      </View>
      {largeText ? null : <ForwardIcon color={c.textMuted} size={icon.medium} />}
    </PressableScale>
  );
}

/** The person's prescriptions, newest visit first, and the way to add one for them. */
export function PrescriptionList({ prescriptions, member, lang }: { prescriptions: Prescription[]; member: Member; lang: Lang }) {
  const router = useRouter();
  const once = useOpenOnce();
  const words = prescriptionCopy(lang);
  const [all, setAll] = useState(false);
  // None can be added for someone who has died, so there is nothing to say when there are none.
  if (member.passedAway && prescriptions.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text variant="title" accessibilityRole="header">
        {words.title}
      </Text>
      {prescriptions.length === 0 ? (
        <Text muted>{words.none}</Text>
      ) : (
        <View>
          {(all ? prescriptions : prescriptions.slice(0, FIRST)).map((prescription, index) => (
            <PrescriptionRow key={prescription.id} prescription={prescription} divided={index > 0} lang={lang} />
          ))}
        </View>
      )}
      {all || prescriptions.length <= FIRST ? null : (
        <Button label={words.showAll(prescriptions.length)} variant="ghost" onPress={() => setAll(true)} />
      )}
      {member.passedAway ? null : (
        <Button
          label={words.add}
          icon={PrescriptionAddIcon}
          variant="secondary"
          onPress={() => once(() => router.push({ pathname: '/prescription/new', params: { memberId: member.id } }))}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.space[2] },
  row: { minHeight: tokens.touch, flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], paddingVertical: tokens.space[2] },
  stacked: { minHeight: tokens.touch, gap: tokens.space[1], paddingVertical: tokens.space[3] },
  divided: { borderTopWidth: tokens.border.hair },
  tile: { width: TILE, height: TILE, alignItems: 'center', justifyContent: 'center', ...leafCorner('chip') },
  words: { flex: 1 },
  photo: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[0], marginTop: tokens.space[0] / 2 },
});
