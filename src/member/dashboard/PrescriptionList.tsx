import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import type { Prescription } from '../../db/prescriptions';
import { formatDay } from '../../domain/dateText';
import { PhotoViewer } from '../../prescriptions/PhotoViewer';
import { PRESCRIPTIONS, openPhotoLabel } from '../../prescriptions/prescriptionCopy';
import { usePhotoUri } from '../../prescriptions/usePhotoUri';
import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { Card } from '../../ui/Card';
import { Text } from '../../ui/Text';

const THUMBNAIL = tokens.touch + tokens.space[4];

function PrescriptionRow({ prescription, onOpenPhoto }: { prescription: Prescription; onOpenPhoto: (uri: string) => void }) {
  const { c } = useTheme();
  const { visitDate, doctor, medicines, photoPath } = prescription;
  const photo = usePhotoUri(photoPath);

  return (
    <Card style={styles.row} testID="prescription-row">
      <View style={styles.text}>
        <Text variant="label">{formatDay(visitDate)}</Text>
        {doctor.trim() === '' ? null : <Text>{doctor}</Text>}
        {medicines.length === 0 ? null : <Text muted>{medicines.join(', ')}</Text>}
      </View>
      {photo === null ? null : (
        <Pressable
          accessibilityLabel={openPhotoLabel(formatDay(visitDate))}
          accessibilityRole="button"
          onPress={() => onOpenPhoto(photo)}
          style={styles.thumbnailButton}
          testID="prescription-thumbnail"
        >
          <Image
            accessible={false}
            resizeMode="cover"
            source={{ uri: photo }}
            style={[styles.thumbnail, { backgroundColor: c.raised }]}
          />
        </Pressable>
      )}
    </Card>
  );
}

/** The person's prescriptions, newest visit first, each with a thumbnail that opens its photo. */
export function PrescriptionList({ prescriptions }: { prescriptions: Prescription[] }) {
  const [openPhoto, setOpenPhoto] = useState<string | null>(null);

  return (
    <View style={styles.section}>
      <Text variant="title" accessibilityRole="header">
        {PRESCRIPTIONS}
      </Text>
      <View style={styles.list}>
        {prescriptions.map((prescription) => (
          <PrescriptionRow key={prescription.id} prescription={prescription} onOpenPhoto={setOpenPhoto} />
        ))}
      </View>
      <PhotoViewer uri={openPhoto} onClose={() => setOpenPhoto(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.space[2] },
  list: { gap: tokens.space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  text: { flex: 1, gap: tokens.space[0] },
  // The tap area is at least a touch target; the picture inside is a little bigger than that.
  thumbnailButton: { minWidth: tokens.touch, minHeight: tokens.touch, alignItems: 'center', justifyContent: 'center' },
  thumbnail: { width: THUMBNAIL, height: THUMBNAIL, borderRadius: tokens.radius.sm },
});
