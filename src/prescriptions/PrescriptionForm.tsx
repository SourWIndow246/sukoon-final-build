import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Linking, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

import type { RxReading } from '../../supabase/functions/_shared/readPrescription';
import { useAccountId, useDb } from '../db/DbProvider';
import { addPrescription, type Prescription } from '../db/prescriptions';
import type { Member } from '../domain/types';
import { useLang } from '../i18n';
import { withPending } from '../member/drafts';
import { Chips, Field, Problem, TextField } from '../member/Field';
import { FormPage, FormScroll, LeaveSheet } from '../member/FormPage';
import { formCopy } from '../member/formCopy';
import { useLeaveGuard } from '../member/useLeaveGuard';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { CameraIcon, GalleryIcon, TrashIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { TagInput } from '../ui/TagInput';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { dropDraft, keepDraft, type RxDraft } from './draft';
import { PhotoViewer } from './PhotoViewer';
import { deletePhotos, editPrescription, photoUri, savePhoto, sealPhoto } from './photos';
import { prescriptionCopy } from './prescriptionCopy';
import { ReadFromPhoto, ScanLine } from './ReadFromPhoto';
import { RxReader } from './RxReader';
import { parseVisitDate, visitDateText, withSlashes } from './visitDate';

type PrescriptionFormProps = {
  /** Everyone it could be for. */
  members: Member[];
  /** Who to choose to begin with, if they are in the family. */
  initialMemberId?: string;
  /** A saved prescription to correct. Leaving without saving changes nothing about it. */
  existing?: Prescription;
  /** What was filled in when Android closed Sukoon behind the camera. */
  draft?: RxDraft | null;
  /** Leave the form: back to where it was opened from. */
  onClose: () => void;
};

/** Fields a reading of the photo can fill in. */
type ReadField = 'doctor' | 'date' | 'medicines';

const NO_SUGGESTIONS: string[] = [];
const NONE_READ: ReadonlySet<ReadField> = new Set();
const DATE_LENGTH = 10; // DD/MM/YYYY
const PHOTO_HEIGHT = tokens.touch * 4;
// The picker scales the photo down to this quality, so a prescription does not fill the phone.
const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };

/** Who is chosen when the form opens: who the link named, else the only person there is. */
function firstChoice(members: Member[], wanted: string | null | undefined): string | null {
  const named = members.find((member) => member.id === wanted);
  if (named) return named.id;
  return members.length === 1 ? members[0].id : null;
}

/** "2026-10-20" as the form shows it. */
function shownDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return visitDateText(new Date(y, m - 1, d));
}

/**
 * Adds a prescription from a past doctor visit, or corrects one: who it is for, a photo, the doctor,
 * the date, the medicines written on it and any notes. Sukoon keeps these as the person wrote them and
 * says nothing about the medicines. With the person's leave, the photo can be read by AI to fill in
 * what is still empty; the person checks it before Save.
 */
export function PrescriptionForm({ members, initialMemberId, existing, draft, onClose }: PrescriptionFormProps) {
  const { c, largeText } = useTheme();
  const lang = useLang();
  const words = prescriptionCopy(lang);
  const db = useDb();
  const accountId = useAccountId();
  const toast = useToast();

  // What the form opens with, before anything recovered is put on it.
  const [blank] = useState(() => ({
    memberId: firstChoice(members, existing?.memberId ?? initialMemberId),
    doctor: existing?.doctor ?? '',
    dateText: existing === undefined ? visitDateText() : shownDate(existing.visitDate),
    medicines: existing?.medicines ?? [],
    medicineDraft: '',
    notes: existing?.notes ?? '',
    photoPath: existing?.photoPath ?? null,
  }));
  const [start] = useState(() =>
    // Without a photo of its own it keeps the one that is saved: a photo is never lost by coming back.
    draft ? { ...blank, ...draft, memberId: firstChoice(members, draft.memberId), photoPath: draft.photoPath ?? blank.photoPath } : blank,
  );

  const [memberId, setMemberId] = useState(start.memberId);
  const [doctor, setDoctor] = useState(start.doctor);
  const [dateText, setDateText] = useState(start.dateText);
  const [medicines, setMedicines] = useState(start.medicines);
  // What is typed in the medicines box but not yet added with its Add button.
  const [medicineDraft, setMedicineDraft] = useState(start.medicineDraft);
  const [notes, setNotes] = useState(start.notes);
  const [photoPath, setPhotoPath] = useState(start.photoPath);
  /** What an Image can show for it: a photo of a saved prescription is inside the encrypted database. */
  const [photo, setPhoto] = useState<string | null>(null);
  /** The photo is kept, but cannot be shown. */
  const [photoGone, setPhotoGone] = useState(false);
  const [photoProblem, setPhotoProblem] = useState<'refused' | 'failed' | null>(null);
  const [viewing, setViewing] = useState(false);
  const [reading, setReading] = useState(false);
  const [read, setRead] = useState(NONE_READ);
  // Complaints stay hidden until the first Save, then follow every keystroke.
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  // State would still read false for a second tap in the same moment; a ref does not.
  const saveBusy = useRef(false);
  const photoBusy = useRef(false);
  const mounted = useRef(true);
  // The copy of a photo this form made, and whether a saved prescription now owns it. A photo that was
  // saved before is never here, so leaving the form cannot delete it.
  const photoCopy = useRef<string | null>(start.photoPath === blank.photoPath ? null : start.photoPath);
  const saved = useRef(false);
  // The date starts as today; it counts as empty for a reading until the person changes it.
  const dateTouched = useRef(existing !== undefined || start.dateText !== blank.dateText);

  const scroll = useRef<ScrollViewInstance>(null);
  const tops = useRef({ member: 0, date: 0 });

  // A photo copied for a form that is left without saving would stay on the phone for nothing. While a save
  // is under way the photo is the save's: it is let go of only if that fails.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (!saved.current && !saveBusy.current && photoCopy.current !== null) deletePhotos([photoCopy.current]);
    };
  }, []);

  // A photo that was just taken is a plain file and shows as it is; a sealed one has to be read.
  useEffect(() => {
    setPhotoGone(false);
    if (photoPath === null || photoPath === photoCopy.current) {
      setPhoto(photoPath);
      return;
    }
    let live = true;
    setPhoto(null);
    photoUri(db, photoPath).then(
      (uri) => live && setPhoto(uri),
      () => live && setPhotoGone(true),
    );
    return () => {
      live = false;
    };
  }, [db, photoPath]);

  const now = { memberId, doctor, dateText, medicines, medicineDraft, notes, photoPath };
  const latest = useRef(now);
  latest.current = now;

  const leave = useCallback(() => {
    void dropDraft(db).catch(() => undefined);
    onClose();
  }, [db, onClose]);
  const changed = useCallback(
    () => (Object.keys(blank) as (keyof typeof blank)[]).some((key) => JSON.stringify(latest.current[key]) !== JSON.stringify(blank[key])),
    [blank],
  );
  const guard = useLeaveGuard(changed, leave, saveBusy);

  const visitDate = parseVisitDate(dateText);
  const memberError = showErrors && memberId === null ? words.chooseMember : undefined;
  const dateError = showErrors && visitDate === null ? words.badDate : undefined;

  /** The person has seen to this field themselves, so it no longer says it came from the photo. */
  const touched = (field: ReadField) =>
    setRead((fields) => (fields.has(field) ? new Set([...fields].filter((f) => f !== field)) : fields));

  /** Fill in what is still empty from a reading of the photo. Nothing the person wrote is replaced. */
  function fillFrom(result: RxReading) {
    const form = latest.current;
    const filled = new Set<ReadField>();
    if (result.doctor !== '' && form.doctor.trim() === '') {
      setDoctor(result.doctor);
      filled.add('doctor');
    }
    // Empty means still today's default, or cleared by the person.
    if (result.visitDate !== '' && (!dateTouched.current || form.dateText.trim() === '')) {
      setDateText(shownDate(result.visitDate));
      filled.add('date');
    }
    const have = new Set(form.medicines.map((name) => name.toLowerCase()));
    const more = result.medicines.filter((name) => !have.has(name.toLowerCase()));
    if (more.length > 0) {
      setMedicines([...form.medicines, ...more]);
      filled.add('medicines');
    }
    setRead(filled);
  }

  /** Keep this copy as the form's photo, and let go of the copy it replaces. A saved photo goes only when this is saved. */
  function replacePhoto(path: string | null) {
    if (photoCopy.current !== null) deletePhotos([photoCopy.current]);
    photoCopy.current = path;
    setPhotoPath(path);
  }

  async function pick(source: 'camera' | 'gallery') {
    if (photoBusy.current || saveBusy.current) return;
    photoBusy.current = true;
    setPhotoProblem(null);
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setPhotoProblem('refused');
          return;
        }
      }
      // Android may close Sukoon behind the camera. PhotoSweep comes back to this when it opens again.
      await keepDraft(db, { ...latest.current, at: new Date().toISOString(), editId: existing?.id ?? null }).catch(() => undefined);
      const result = await (source === 'camera'
        ? ImagePicker.launchCameraAsync(PICKER_OPTIONS)
        : ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS)
      ).finally(() => dropDraft(db).catch(() => undefined));
      const uri = result.canceled ? undefined : result.assets[0]?.uri;
      if (uri === undefined) return;

      const copy = await savePhoto(uri, accountId);
      if (mounted.current && !saveBusy.current) {
        replacePhoto(copy);
        return;
      }
      // The form was left, or is being saved with the photo it had, while this one was being copied.
      deletePhotos([copy]);
      if (mounted.current) setPhotoProblem('failed');
    } catch {
      if (mounted.current) setPhotoProblem('failed');
    } finally {
      photoBusy.current = false;
    }
  }

  async function save() {
    if (saveBusy.current) return;
    setShowErrors(true);
    if (memberId === null || visitDate === null) {
      const top = memberId === null ? tops.current.member : tops.current.date;
      scroll.current?.scrollTo({ y: Math.max(0, top - tokens.space[3]), animated: true });
      return;
    }

    saveBusy.current = true;
    setSaving(true);
    setSaveFailed(false);
    const input = {
      memberId,
      visitDate,
      doctor: doctor.trim(),
      medicines: withPending(medicines, medicineDraft),
      notes: notes.trim(),
      photoPath,
    };
    try {
      if (existing === undefined) await addPrescription(db, input);
      else await editPrescription(db, existing.id, input);
    } catch {
      saveBusy.current = false;
      if (!mounted.current) {
        if (photoCopy.current !== null) deletePhotos([photoCopy.current]);
        return;
      }
      setSaving(false);
      setSaveFailed(true);
      return;
    }
    saved.current = true;
    // The photo goes into the encrypted database. If it will not, it is kept and tried at the next opening.
    if (existing === undefined && photoPath !== null) await sealPhoto(db, photoPath).catch(() => undefined);
    toast.show(words.saved, 'success');
    if (mounted.current) leave();
  }

  const showsProblem = memberError !== undefined || dateError !== undefined;

  return (
    <FormPage
      onClose={guard.tryLeave}
      testID="prescription-keyboard"
      footer={
        <>
          {saveFailed ? <Problem>{words.saveFailed}</Problem> : showsProblem ? <Problem>{formCopy(lang).fixAbove}</Problem> : null}
          <Button label={existing === undefined ? words.save : words.saveChanges} loading={saving} onPress={() => void save()} />
        </>
      }
    >
      <FormScroll scrollRef={scroll}>
        <View style={styles.heading}>
          <Text variant="display" accessibilityRole="header">
            {existing === undefined ? words.add : words.correct}
          </Text>
          <Text>{draft ? words.photoBack : existing === undefined ? words.addHint : words.optional}</Text>
        </View>

        <View onLayout={(event) => (tops.current.member = event.nativeEvent.layout.y)}>
          <Field error={memberError} label={words.whoFor} testID="field-member">
            <Chips>
              {members.map((member) => (
                <Chip key={member.id} label={member.name} onPress={() => setMemberId(member.id)} selected={memberId === member.id} />
              ))}
            </Chips>
          </Field>
        </View>

        <View style={[styles.panel, { backgroundColor: c.raised }]}>
          <Field label={words.photo} testID="field-photo">
            {photoPath !== null ? (
              <>
                {photoGone ? (
                  <Problem>{words.photoGone}</Problem>
                ) : (
                  <PressableScale
                    accessibilityRole="imagebutton"
                    accessibilityLabel={words.openPhoto}
                    onPress={() => setViewing(true)}
                    style={[styles.photo, { backgroundColor: c.surface }]}
                  >
                    {photo === null ? null : (
                      <Image accessibilityLabel={words.photo} onError={() => setPhotoGone(true)} resizeMode="contain" source={{ uri: photo }} style={styles.image} />
                    )}
                    {reading ? <ScanLine height={PHOTO_HEIGHT} /> : null}
                  </PressableScale>
                )}
                {photoPath === photoCopy.current ? <RxReader photoPath={photoPath} onRead={fillFrom} onReading={setReading} /> : null}
                <Button icon={TrashIcon} label={words.removePhoto} disabled={saving} onPress={() => replacePhoto(null)} variant="ghost" />
              </>
            ) : null}
            <View style={largeText ? styles.stack : styles.pair}>
              <Button icon={CameraIcon} label={words.takePhoto} onPress={() => void pick('camera')} variant="secondary" style={styles.grow} />
              <Button icon={GalleryIcon} label={words.choosePhoto} onPress={() => void pick('gallery')} variant="secondary" style={styles.grow} />
            </View>
            {photoProblem === null ? null : <Problem>{photoProblem === 'refused' ? words.cameraRefused : words.photoFailed}</Problem>}
            {photoProblem === 'refused' ? (
              <Button label={words.phoneSettings} onPress={() => void Linking.openSettings().catch(() => undefined)} variant="ghost" />
            ) : null}
          </Field>
        </View>

        <ReadFromPhoto filled={read.has('doctor')}>
          <Field label={words.doctor} testID="field-doctor">
            <TextField
              accessibilityLabel={words.doctor}
              autoCapitalize="words"
              onChangeText={(text) => {
                touched('doctor');
                setDoctor(text);
              }}
              value={doctor}
            />
          </Field>
        </ReadFromPhoto>

        <View onLayout={(event) => (tops.current.date = event.nativeEvent.layout.y)}>
          <ReadFromPhoto filled={read.has('date')}>
            <Field error={dateError} hint={words.dateHint} label={words.date} testID="field-date">
              <TextField
                accessibilityLabel={words.date}
                accessibilityHint={dateError ?? words.dateHint}
                invalid={dateError !== undefined}
                keyboardType="number-pad"
                maxLength={DATE_LENGTH}
                onChangeText={(text) => {
                  dateTouched.current = true;
                  touched('date');
                  setDateText(withSlashes(dateText, text));
                }}
                value={dateText}
              />
            </Field>
          </ReadFromPhoto>
        </View>

        <ReadFromPhoto filled={read.has('medicines')}>
          <Field hint={words.medicinesHint} label={words.medicines} testID="field-medicines">
            <TagInput
              label={words.medicines}
              onChange={(next) => {
                touched('medicines');
                setMedicines(next);
              }}
              initialDraft={start.medicineDraft}
              onDraftChange={setMedicineDraft}
              suggestions={NO_SUGGESTIONS}
              value={medicines}
            />
          </Field>
        </ReadFromPhoto>

        <Field label={words.notes} testID="field-notes">
          <TextField accessibilityLabel={words.notes} multiline onChangeText={setNotes} value={notes} />
        </Field>
      </FormScroll>

      <PhotoViewer uri={viewing && !photoGone ? photo : null} onClose={() => setViewing(false)} />
      <LeaveSheet visible={guard.asking} onStay={guard.stay} onLeave={guard.leave} />
    </FormPage>
  );
}

const styles = StyleSheet.create({
  heading: { gap: tokens.space[0] },
  panel: { padding: tokens.space[3], ...leafCorner('card') },
  photo: { height: PHOTO_HEIGHT, overflow: 'hidden', ...leafCorner('button') },
  image: { width: '100%', height: '100%' },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] },
  stack: { gap: tokens.space[1] },
  grow: { flexGrow: 1 },
});
