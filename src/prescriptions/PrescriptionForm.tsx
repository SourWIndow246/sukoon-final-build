import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Images, Trash2 } from 'lucide-react-native';

import type { RxReading } from '../../supabase/functions/_shared/readPrescription';
import { useAccountId, useDb } from '../db/DbProvider';
import { addPrescription } from '../db/prescriptions';
import type { Member } from '../domain/types';
import { Chips, Field, TextField } from '../member/Field';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { KeyboardAware } from '../ui/KeyboardAware';
import { Screen } from '../ui/Screen';
import { TagInput } from '../ui/TagInput';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { RxReader } from './RxReader';
import { deletePhotos, savePhoto, sealPhoto } from './photos';
import {
  ADD_PRESCRIPTION,
  BAD_DATE,
  CAMERA_REFUSED,
  CHOOSE_MEMBER,
  CHOOSE_PHOTO,
  DOCTOR,
  MEDICINES,
  NOTES,
  PHOTO,
  PHOTO_FAILED,
  REMOVE_PHOTO,
  SAVE,
  SAVED,
  SAVE_FAILED,
  TAKE_PHOTO,
  VISIT_DATE,
  VISIT_DATE_HINT,
  WHO_FOR,
} from './prescriptionCopy';
import { parseVisitDate, visitDateText } from './visitDate';

type PrescriptionFormProps = {
  /** Everyone in the family, to choose who the prescription is for. */
  members: Member[];
  /** Who to choose to begin with, if they are in the family. */
  initialMemberId?: string;
  /** Leave the form: back to where it was opened from. */
  onClose: () => void;
};

const NO_SUGGESTIONS: string[] = [];
const DATE_LENGTH = 10; // DD/MM/YYYY
const PHOTO_HEIGHT = tokens.touch * 4;
// The picker scales the photo down to this quality, so a prescription does not fill the phone.
const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };

/** Who is chosen when the form opens: who the link named, else the only person there is. */
function firstChoice(members: Member[], wanted: string | undefined): string | null {
  const named = members.find((member) => member.id === wanted);
  if (named) return named.id;
  return members.length === 1 ? members[0].id : null;
}

/** The medicines with the one still being typed added too, unless it is blank or already there. */
function withPending(medicines: string[], draft: string): string[] {
  const pending = draft.trim().replace(/\s+/g, ' ');
  if (pending === '' || medicines.some((m) => m.toLowerCase() === pending.toLowerCase())) return medicines;
  return [...medicines, pending];
}

/**
 * Adds a prescription from a past doctor visit: who it is for, a photo, the doctor, the date, the
 * medicines written on it and any notes. Sukoon keeps these as the person wrote them and says
 * nothing about the medicines. With the person's leave, the photo can be read by AI to fill in what
 * is still empty; the person checks it before Save.
 */
export function PrescriptionForm({ members, initialMemberId, onClose }: PrescriptionFormProps) {
  const { c } = useTheme();
  const db = useDb();
  const accountId = useAccountId();
  const toast = useToast();

  const [memberId, setMemberId] = useState<string | null>(() => firstChoice(members, initialMemberId));
  const [doctor, setDoctor] = useState('');
  const [dateText, setDateText] = useState(() => visitDateText());
  const [medicines, setMedicines] = useState<string[]>([]);
  // What is typed in the medicines box but not yet added with its Add button.
  const [medicineDraft, setMedicineDraft] = useState('');
  const [notes, setNotes] = useState('');
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);
  // Complaints stay hidden until the first Save, then follow every keystroke.
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  // State would still read false for a second tap in the same moment; a ref does not.
  const saveBusy = useRef(false);
  const photoBusy = useRef(false);
  const mounted = useRef(true);
  // The copy of the photo this form made, and whether a saved prescription now owns it.
  const photoCopy = useRef<string | null>(null);
  const saved = useRef(false);
  // The date starts as today; it counts as empty for a reading until the person changes it.
  const dateTouched = useRef(false);

  // A photo copied for a form that is left without saving would stay on the phone for nothing.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (!saved.current && photoCopy.current !== null) deletePhotos([photoCopy.current]);
    };
  }, []);

  const visitDate = parseVisitDate(dateText);
  const memberError = showErrors && memberId === null ? CHOOSE_MEMBER : undefined;
  const dateError = showErrors && visitDate === null ? BAD_DATE : undefined;

  /** Fill in what is still empty from a reading of the photo. Nothing the person wrote is replaced. */
  function fillFrom(reading: RxReading) {
    if (reading.doctor !== '') setDoctor((now) => (now.trim() === '' ? reading.doctor : now));
    if (reading.visitDate !== '') {
      const [y, m, d] = reading.visitDate.split('-').map(Number);
      const read = visitDateText(new Date(y, m - 1, d));
      // Empty means still today's default, or cleared by the person.
      setDateText((now) => (!dateTouched.current || now.trim() === '' ? read : now));
    }
    setMedicines((now) => {
      const have = new Set(now.map((name) => name.toLowerCase()));
      return [...now, ...reading.medicines.filter((name) => !have.has(name.toLowerCase()))];
    });
  }

  /** Keep this copy as the form's photo, and let go of the one it replaces. */
  function replacePhoto(path: string | null) {
    if (photoCopy.current !== null) deletePhotos([photoCopy.current]);
    photoCopy.current = path;
    setPhotoPath(path);
  }

  async function pick(source: 'camera' | 'gallery') {
    if (photoBusy.current) return;
    photoBusy.current = true;
    setPhotoMessage(null);
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setPhotoMessage(CAMERA_REFUSED);
          return;
        }
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(PICKER_OPTIONS)
          : await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
      const uri = result.canceled ? undefined : result.assets[0]?.uri;
      if (uri === undefined) return;

      const copy = await savePhoto(uri, accountId);
      if (mounted.current) replacePhoto(copy);
      else deletePhotos([copy]); // the form was left while the photo was being copied
    } catch {
      if (mounted.current) setPhotoMessage(PHOTO_FAILED);
    } finally {
      photoBusy.current = false;
    }
  }

  async function save() {
    if (saveBusy.current) return;
    setShowErrors(true);
    if (memberId === null || visitDate === null) return;

    saveBusy.current = true;
    setSaving(true);
    setSaveFailed(false);
    try {
      await addPrescription(db, {
        memberId,
        visitDate,
        doctor: doctor.trim(),
        medicines: withPending(medicines, medicineDraft),
        notes: notes.trim(),
        photoPath,
      });
    } catch {
      saveBusy.current = false;
      setSaving(false);
      setSaveFailed(true);
      return;
    }
    saved.current = true;
    // The photo goes into the encrypted database. If it will not, it is kept and tried at the next opening.
    if (photoPath !== null) await sealPhoto(db, photoPath).catch(() => undefined);
    toast.show(SAVED);
    onClose();
  }

  return (
    <KeyboardAware style={{ backgroundColor: c.bg }} testID="prescription-keyboard">
      <Screen scroll title={ADD_PRESCRIPTION}>
        <View style={styles.form}>
          <Field error={memberError} label={WHO_FOR} testID="field-member">
            <Chips>
              {members.map((member) => (
                <Chip
                  key={member.id}
                  label={member.name}
                  onPress={() => setMemberId(member.id)}
                  selected={memberId === member.id}
                />
              ))}
            </Chips>
          </Field>

          <Field label={PHOTO} testID="field-photo">
            {photoPath !== null ? (
              <>
                <Image
                  accessibilityLabel={PHOTO}
                  accessibilityRole="image"
                  resizeMode="cover"
                  source={{ uri: photoPath }}
                  style={[styles.photo, { backgroundColor: c.raised }]}
                />
                <Button icon={Trash2} label={REMOVE_PHOTO} onPress={() => replacePhoto(null)} variant="secondary" />
                <RxReader photoPath={photoPath} onRead={fillFrom} />
              </>
            ) : null}
            <View style={styles.photoButtons}>
              <Button icon={Camera} label={TAKE_PHOTO} onPress={() => void pick('camera')} variant="secondary" />
              <Button icon={Images} label={CHOOSE_PHOTO} onPress={() => void pick('gallery')} variant="secondary" />
            </View>
            {photoMessage !== null ? (
              <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={{ color: c.red }}>
                {photoMessage}
              </Text>
            ) : null}
          </Field>

          <Field label={DOCTOR} testID="field-doctor">
            <TextField accessibilityLabel={DOCTOR} autoCapitalize="words" onChangeText={setDoctor} value={doctor} />
          </Field>

          <Field error={dateError} hint={VISIT_DATE_HINT} label={VISIT_DATE} testID="field-date">
            <TextField
              accessibilityLabel={VISIT_DATE}
              invalid={dateError !== undefined}
              keyboardType="numbers-and-punctuation"
              maxLength={DATE_LENGTH}
              onChangeText={(text) => {
                dateTouched.current = true;
                setDateText(text);
              }}
              value={dateText}
            />
          </Field>

          <Field label={MEDICINES} testID="field-medicines">
            <TagInput
              label={MEDICINES}
              onChange={setMedicines}
              onDraftChange={setMedicineDraft}
              suggestions={NO_SUGGESTIONS}
              value={medicines}
            />
          </Field>

          <Field label={NOTES} testID="field-notes">
            <TextField accessibilityLabel={NOTES} multiline onChangeText={setNotes} value={notes} />
          </Field>

          {saveFailed ? (
            <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={{ color: c.red }}>
              {SAVE_FAILED}
            </Text>
          ) : null}
          <Button label={SAVE} loading={saving} onPress={() => void save()} />
        </View>
      </Screen>
    </KeyboardAware>
  );
}

const styles = StyleSheet.create({
  form: { gap: tokens.space[4] },
  photo: { height: PHOTO_HEIGHT, borderRadius: tokens.radius.md },
  photoButtons: { gap: tokens.space[1] },
});
