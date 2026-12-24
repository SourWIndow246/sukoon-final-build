import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';

import { useDb } from '../db/DbProvider';
import type { Prescription } from '../db/prescriptions';
import { formatDay } from '../domain/dateText';
import type { Member } from '../domain/types';
import { useLang } from '../i18n';
import { Problem } from '../member/Field';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { Foliage, LeafAvatar } from '../ui/art';
import { Button } from '../ui/Button';
import { BackIcon, DoctorIcon, EditIcon, InfoIcon, MedicineIcon, TrashIcon, ZoomInIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { useOpenOnce } from '../ui/useOpenOnce';
import { PhotoViewer } from './PhotoViewer';
import { photoUri, removePrescription } from './photos';
import { prescriptionCopy } from './prescriptionCopy';

const PHOTO_HEIGHT = tokens.touch * 6;
const FACE = tokens.touch;
const LEAVES = tokens.touch * 4;

/** The photo, big enough to know it by, and one tap from as big as it goes. */
function Photo({ path }: { path: string }) {
  const { c, icon } = useTheme();
  const db = useDb();
  const words = prescriptionCopy(useLang());
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [viewing, setViewing] = useState(false);

  useEffect(() => {
    let live = true;
    setFailed(false);
    photoUri(db, path).then(
      (found) => live && setUri(found),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [db, path]);

  if (failed) return <Problem>{words.photoGone}</Problem>;
  return (
    <View style={styles.photoPart}>
      {/* Its place is kept while it is read, so nothing below it moves. */}
      <PressableScale
        accessibilityRole="imagebutton"
        accessibilityLabel={words.openPhoto}
        onPress={() => setViewing(true)}
        style={[styles.photo, { backgroundColor: c.raised }]}
        testID="prescription-photo"
      >
        {uri === null ? null : (
          <Image accessibilityLabel={words.photo} onError={() => setFailed(true)} resizeMode="contain" source={{ uri }} style={styles.image} />
        )}
      </PressableScale>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.line}>
        <ZoomInIcon color={c.accent} size={icon.small} />
        <Text variant="caption">{words.openPhoto}</Text>
      </View>
      <PhotoViewer uri={viewing ? uri : null} onClose={() => setViewing(false)} />
    </View>
  );
}

type PrescriptionPageProps = { prescription: Prescription; member: Member | undefined; onBack: () => void };

/** One prescription as it was written down: whose it is, the photo, the doctor, the medicines and what was said. */
export function PrescriptionPage({ prescription, member, onBack }: PrescriptionPageProps) {
  const { c, icon, largeText } = useTheme();
  const db = useDb();
  const router = useRouter();
  const once = useOpenOnce();
  const toast = useToast();
  const lang = useLang();
  const words = prescriptionCopy(lang);
  const { width } = useWindowDimensions();
  const { id, visitDate, doctor, medicines, notes, photoPath } = prescription;

  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [failed, setFailed] = useState(false);

  // State would still read false for a second tap in the same moment; a ref does not.
  const busy = useRef(false);

  async function remove() {
    if (busy.current) return;
    busy.current = true;
    setRemoving(true);
    setFailed(false);
    try {
      await removePrescription(db, id);
    } catch {
      busy.current = false;
      setRemoving(false);
      setFailed(true);
      return;
    }
    toast.show(words.removed, 'success');
    onBack();
  }

  return (
    <Screen scroll backdrop={<Foliage variant="corner" width={width} height={LEAVES} />}>
      <View style={styles.page}>
        <View style={styles.bar}>
          <Button label={words.back} icon={BackIcon} variant="ghost" onPress={onBack} style={styles.back} />
          <Button
            label={words.edit}
            icon={EditIcon}
            variant="ghost"
            onPress={() => once(() => router.push(`/prescription/edit?id=${encodeURIComponent(id)}`))}
            style={styles.edit}
          />
        </View>

        <View style={styles.heading}>
          <Text variant="caption" muted>
            {words.one}
          </Text>
          <Text variant="display" accessibilityRole="header">
            {formatDay(visitDate, lang)}
          </Text>
          {member === undefined ? null : (
            <View style={styles.line}>
              {largeText ? null : <LeafAvatar face={member.face} age={member.age} size={FACE} />}
              <Text style={styles.fill}>{words.forWhom(member.name)}</Text>
            </View>
          )}
          {doctor.trim() === '' ? null : (
            <View style={styles.line}>
              <DoctorIcon color={c.accent} size={icon.tab} />
              <Text variant="label" style={styles.fill}>
                {doctor}
              </Text>
            </View>
          )}
        </View>

        {photoPath === null ? null : <Photo path={photoPath} />}

        <View style={styles.part}>
          <Text variant="title" accessibilityRole="header">
            {words.medicines}
          </Text>
          {medicines.length === 0 ? <Text muted>{words.noMedicines}</Text> : null}
          {medicines.map((name, index) => (
            <View key={`${index}-${name}`} style={styles.line}>
              <MedicineIcon color={c.accent} size={icon.medium} />
              <Text variant="label" style={styles.fill}>
                {name}
              </Text>
            </View>
          ))}
          <View style={[styles.note, { backgroundColor: c.raised }]}>
            <InfoIcon color={c.accent} size={icon.medium} />
            <Text variant="caption" style={styles.fill}>
              {words.asWritten}
            </Text>
          </View>
        </View>

        {notes.trim() === '' ? null : (
          <View style={styles.part}>
            <Text variant="title" accessibilityRole="header">
              {words.notesShort}
            </Text>
            <Text>{notes}</Text>
          </View>
        )}

        <Button label={words.remove} icon={TrashIcon} variant="ghost" onPress={() => setAsking(true)} />
      </View>

      <Sheet visible={asking} onClose={() => setAsking(false)} dismissable={!removing} title={words.removeTitle}>
        <View style={styles.sheet}>
          <Text>{words.removeWhat}</Text>
          {failed ? <Problem>{words.removeFailed}</Problem> : null}
          <Button label={words.removeNo} disabled={removing} onPress={() => setAsking(false)} />
          <Button label={words.removeYes} icon={TrashIcon} variant="danger" loading={removing} onPress={() => void remove()} />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: tokens.space[4] },
  bar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  back: { paddingHorizontal: tokens.space[1], marginLeft: -tokens.space[1] },
  edit: { paddingHorizontal: tokens.space[1], marginRight: -tokens.space[1] },
  heading: { gap: tokens.space[1] },
  line: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  fill: { flex: 1 },
  photoPart: { gap: tokens.space[1] },
  photo: { height: PHOTO_HEIGHT, overflow: 'hidden', ...leafCorner('card') },
  image: { width: '100%', height: '100%' },
  part: { gap: tokens.space[2] },
  note: { flexDirection: 'row', gap: tokens.space[1], padding: tokens.space[2], ...leafCorner('chip') },
  sheet: { gap: tokens.space[2] },
});
