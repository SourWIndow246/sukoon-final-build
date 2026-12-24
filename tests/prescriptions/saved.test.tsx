// A saved prescription: opened, corrected and deleted, leaving a half-filled one, and coming back to one
// after Android closed Sukoon behind the camera. Real routes and a real in-memory database.

import { BackHandler, Text as NativeText } from 'react-native';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import OnePrescription from '../../app/prescription/[id]';
import EditPrescription from '../../app/prescription/edit';
import NewPrescription from '../../app/prescription/new';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { addPrescription, getPrescription, listPrescriptions } from '../../src/db/prescriptions';
import { formCopy } from '../../src/member/formCopy';
import { keepDraft, readDraft, type RxDraft } from '../../src/prescriptions/draft';
import { PhotoSweep } from '../../src/prescriptions/PhotoSweep';
import { sealedPhoto } from '../../src/prescriptions/photos';
import { prescriptionCopy } from '../../src/prescriptions/prescriptionCopy';
import { member } from '../db/fixtures';
import { contents, files, resetFiles } from '../export/fakeFileSystem';
import { TEST_ACCOUNT_ID, closeDb, freshDb } from '../screens/currentDb';
import { layoutIn, renderScreens } from '../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});
const mockPicker = { pending: jest.fn(), gallery: jest.fn() };
jest.mock('expo-image-picker', () => ({
  getPendingResultAsync: () => mockPicker.pending(),
  launchImageLibraryAsync: () => mockPicker.gallery(),
}));

const words = prescriptionCopy('English');
const form = formCopy('English');
const PICKED = 'file:///cache/ImagePicker/picked.jpg';
const OLD_PHOTO = `file:///data/document/prescriptions/${TEST_ACCOUNT_ID}/old.jpg`;
const cancelled = { canceled: true, assets: null };
const picked = { canceled: false, assets: [{ uri: PICKED }] };

let db: OpenDb;
let id: string;

const Start = () => <NativeText>Start stand-in</NativeText>;
const routes = {
  index: Start,
  'prescription/[id]': OnePrescription,
  'prescription/edit': EditPrescription,
  'prescription/new': NewPrescription,
};
const go = (href: string) => act(async () => router.push(href as never));
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function open(href: string, extra = {}) {
  await renderScreens({ ...routes, ...extra }, '/');
  await screen.findByText('Start stand-in');
  await go(href);
}

beforeEach(async () => {
  db = await freshDb();
  resetFiles();
  files.add(PICKED);
  contents.set(PICKED, 'TkVX');
  mockPicker.pending.mockReset().mockResolvedValue(null);
  mockPicker.gallery.mockReset().mockResolvedValue(cancelled);
  await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62 }));
  await saveMember(db, member({ id: 'dadi', name: 'Dadi', age: 84 }));
  id = await addPrescription(db, {
    memberId: 'papa',
    visitDate: '2026-10-12',
    doctor: 'Dr Mehta',
    medicines: ['Medicine A', 'Medicine B'],
    notes: 'Come back in a week',
    photoPath: OLD_PHOTO,
  });
  await db.run("INSERT INTO prescription_photos (name, data) VALUES ('old.jpg', 'T0xE')");
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('one prescription', () => {
  it('shows all of it, notes included, and opens the photo full size', async () => {
    await open(`/prescription/${id}`);

    expect(await screen.findByText('12 Oct 2026')).toBeOnTheScreen();
    for (const text of ['For Papa', 'Dr Mehta', 'Medicine A', 'Medicine B', 'Come back in a week', words.asWritten]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    await waitFor(() => expect(screen.getByLabelText(words.photo).props.source).toEqual({ uri: 'data:image/jpeg;base64,T0xE' }));

    await fireEvent.press(screen.getByTestId('prescription-photo'));
    expect(await screen.findByTestId('photo-viewer-image')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: words.smaller })).toBeDisabled();
    await press(words.bigger);
    await waitFor(() => expect(screen.getByRole('button', { name: words.smaller })).toBeEnabled());
    await fireEvent.press(screen.getByTestId('photo-viewer-close'));
    await waitFor(() => expect(screen.queryByTestId('photo-viewer-image')).toBeNull());
  });

  it('is deleted with its photo only after the question is answered', async () => {
    await open(`/prescription/${id}`);
    await screen.findByText('Dr Mehta');

    await press(words.remove);
    await press(words.removeNo);
    expect(await getPrescription(db, id)).not.toBeNull();

    await press(words.remove);
    await press(words.removeYes);

    expect(await screen.findByText(words.removed)).toBeOnTheScreen();
    expect(screen).toHavePathname('/');
    expect(await getPrescription(db, id)).toBeNull();
    expect(await sealedPhoto(db, OLD_PHOTO)).toBeNull();
  });

  it('is deleted once by two taps in the same moment, and can be tried again after a failure', async () => {
    await open(`/prescription/${id}`);
    await screen.findByText('Dr Mehta');
    await press(words.remove);
    const tx = jest.spyOn(db, 'tx').mockRejectedValueOnce(new Error('busy'));
    const twice = async () => {
      const yes = screen.getByRole('button', { name: words.removeYes });
      const event = { nativeEvent: {}, currentTarget: yes, target: yes };
      await act(async () => {
        (yes.props.onClick as (e: unknown) => void)(event);
        (yes.props.onClick as (e: unknown) => void)(event);
      });
    };
    await twice();
    expect(await screen.findByText(words.removeFailed)).toBeOnTheScreen();
    expect(tx).toHaveBeenCalledTimes(1);

    await twice();
    expect(await screen.findByText(words.removed)).toBeOnTheScreen();
    expect(tx).toHaveBeenCalledTimes(2);
  });

  it('says so when it is gone', async () => {
    await open('/prescription/nothing');
    expect(await screen.findByText(words.missing)).toBeOnTheScreen();
    await press(words.back);
    expect(await screen.findByText('Start stand-in')).toBeOnTheScreen();
  });

  it('reads in Hindi with no English left in it', async () => {
    await open(`/prescription/${id}`, { _layout: layoutIn('Hindi') });
    const hindi = prescriptionCopy('Hindi');
    expect(await screen.findByText(hindi.medicines)).toBeOnTheScreen();
    expect(screen.getByText('12 अक्टूबर 2026')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: hindi.remove })).toBeOnTheScreen();
  });
});

describe('correcting one', () => {
  const edit = async () => {
    await open(`/prescription/edit?id=${id}`);
    await screen.findByText(words.correct);
  };

  it('starts as it was saved and saves what was changed, to another person too', async () => {
    await edit();
    expect(screen.getByLabelText(words.date).props.value).toBe('12/10/2026');
    expect(screen.getByRole('button', { name: 'Papa' })).toBeSelected();

    await press('Dadi');
    await fireEvent.changeText(screen.getByLabelText(words.doctor), 'Dr Rao');
    await press('Remove Medicine B');
    await press(words.saveChanges);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect(await getPrescription(db, id)).toMatchObject({ memberId: 'dadi', doctor: 'Dr Rao', medicines: ['Medicine A'], photoPath: OLD_PHOTO });
    expect(await sealedPhoto(db, OLD_PHOTO)).toBe('T0xE');
    expect(await listPrescriptions(db, 'papa')).toEqual([]);
  });

  it('keeps the saved photo when a new one is chosen and the form is left', async () => {
    await edit();
    mockPicker.gallery.mockResolvedValue(picked);
    await press(words.choosePhoto);
    await waitFor(() => expect(screen.getByLabelText(words.photo).props.source.uri).toMatch(/uuid-/));

    await fireEvent.press(screen.getByTestId('form-close'));
    await press(form.leave);

    expect(await screen.findByText('Start stand-in')).toBeOnTheScreen();
    expect(await sealedPhoto(db, OLD_PHOTO)).toBe('T0xE');
    expect((await getPrescription(db, id))?.photoPath).toBe(OLD_PHOTO);
  });

  it('puts the new photo away and drops the old one once it is saved', async () => {
    await edit();
    mockPicker.gallery.mockResolvedValue(picked);
    await press(words.choosePhoto);
    await waitFor(() => expect(screen.getByLabelText(words.photo).props.source.uri).toMatch(/uuid-/));
    await press(words.saveChanges);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    const path = (await getPrescription(db, id))?.photoPath as string;
    expect(await sealedPhoto(db, path)).toBe('TkVX');
    expect(await sealedPhoto(db, OLD_PHOTO)).toBeNull();
  });

  it.each([
    ['the photo cannot be read', true],
    ['the picture is damaged', false],
  ])('says so when %s, and keeps it unless it is taken off', async (_, unreadable) => {
    const first = db.first.bind(db);
    const reading = jest.spyOn(db, 'first');
    if (unreadable) reading.mockImplementation((sql, args) => (/prescription_photos/.test(sql) ? Promise.reject(new Error('damaged')) : first(sql, args)) as never);
    await edit();
    if (!unreadable) await fireEvent(await screen.findByLabelText(words.photo), 'error');

    expect(await within(screen.getByTestId('field-photo')).findByText(words.photoGone)).toBeOnTheScreen();
    expect(screen.queryByLabelText(words.openPhoto)).toBeNull();
    expect(screen.getByRole('button', { name: words.removePhoto })).toBeOnTheScreen();
    reading.mockRestore();
    await press(words.saveChanges);
    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect((await getPrescription(db, id))?.photoPath).toBe(OLD_PHOTO);
    expect(await sealedPhoto(db, OLD_PHOTO)).toBe('T0xE');
  });

  it('can stay with somebody who has died since', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62, passedAway: true }));
    await edit();
    expect(screen.getByRole('button', { name: 'Papa' })).toBeSelected();
  });
});

describe('leaving a half-filled one', () => {
  it('asks first, from the Close button and from the phone’s Back, and keeps everything when they stay', async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    await open('/prescription/new?memberId=papa');
    await fireEvent.changeText(await screen.findByLabelText(words.doctor), 'Dr Rao');

    // Android asks the newest listener first.
    const goBack = listen.mock.calls[listen.mock.calls.length - 1][1] as () => boolean;
    await act(async () => expect(goBack()).toBe(true));
    expect(await screen.findByText(form.leaveTitle)).toBeOnTheScreen();
    await press(form.keepEditing);
    expect(screen.getByLabelText(words.doctor).props.value).toBe('Dr Rao');

    await fireEvent.press(screen.getByTestId('form-close'));
    await press(form.leave);
    expect(await screen.findByText('Start stand-in')).toBeOnTheScreen();
  });

  /** A new one with a photo, whose save has started and waits for `finish`. */
  async function saving() {
    mockPicker.gallery.mockResolvedValue(picked);
    await open('/prescription/new?memberId=papa');
    await screen.findByLabelText(words.doctor);
    await press(words.choosePhoto);
    const path = (await screen.findByLabelText(words.photo)).props.source.uri as string;
    let finish: (error?: Error) => void = () => undefined;
    const run = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation(async (sql, args) => {
      if (/INSERT INTO prescriptions/.test(sql)) await new Promise<void>((done, fail) => (finish = (error) => (error ? fail(error) : done())));
      return run(sql, args);
    });
    await press(words.save);
    return { path, finish: (error?: Error) => act(async () => finish(error)) };
  }

  it('waits for a save that is under way, and keeps its photo', async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    const { path, finish } = await saving();
    const goBack = listen.mock.calls[listen.mock.calls.length - 1][1] as () => boolean;
    await act(async () => expect(goBack()).toBe(true));
    await fireEvent.press(screen.getByTestId('form-close'));
    expect(screen.queryByText(form.leaveTitle)).toBeNull();
    expect(screen).toHavePathname('/prescription/new');
    expect(screen.getByRole('button', { name: words.removePhoto })).toBeDisabled();

    await finish();
    expect(await screen.findByText('Start stand-in')).toBeOnTheScreen();
    expect(await sealedPhoto(db, path)).toBe('TkVX');
  });

  it('never deletes the photo of a save under way when the form goes some other way, unless that save fails', async () => {
    const { path, finish } = await saving();
    await act(async () => router.back());
    expect(await screen.findByText('Start stand-in')).toBeOnTheScreen();
    expect(files.has(path)).toBe(true);
    await finish();
    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect(await sealedPhoto(db, path)).toBe('TkVX');
    expect(screen).toHavePathname('/');
  });

  it('lets go of the photo when the save fails after the form has gone', async () => {
    const { path, finish } = await saving();
    await act(async () => router.back());
    await finish(new Error('disk full'));
    await waitFor(() => expect(files.has(path)).toBe(false));
  });

  it('just closes when nothing was filled in', async () => {
    await open('/prescription/new?memberId=papa');
    await screen.findByLabelText(words.doctor);
    await fireEvent.press(screen.getByTestId('form-close'));
    expect(await screen.findByText('Start stand-in')).toBeOnTheScreen();
  });

  it('says beside Save that something above is missing', async () => {
    await open('/prescription/new');
    await screen.findByLabelText(words.doctor);
    expect(screen.queryByText(form.fixAbove)).toBeNull();
    await press(words.save);
    expect(screen.getByText(form.fixAbove)).toBeOnTheScreen();
    expect(within(screen.getByTestId('field-member')).getByText(words.chooseMember)).toBeOnTheScreen();
  });
});

describe('when Android closes Sukoon behind the camera', () => {
  const draft = (more: Partial<RxDraft> = {}): RxDraft => ({
    at: new Date().toISOString(),
    editId: null,
    memberId: 'dadi',
    doctor: 'Dr Rao',
    dateText: '01/10/2026',
    medicines: ['Medicine C'],
    medicineDraft: 'Medicine D',
    notes: 'After food',
    photoPath: null,
    ...more,
  });
  // The sweep runs beside every screen, as it does in the real layout.
  const WithSweep = () => (
    <>
      <PhotoSweep />
      <Start />
    </>
  );
  const reopen = () => renderScreens({ ...routes, index: WithSweep }, '/');

  it('comes back to the form with the photo and everything typed, and saves it', async () => {
    await keepDraft(db, draft());
    mockPicker.pending.mockResolvedValue(picked);
    await reopen();

    expect(await screen.findByText(words.photoBack)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Dadi' })).toBeSelected();
    expect(screen.getByLabelText(words.photo).props.source.uri).toMatch(/uuid-/);
    // Everything is there to be seen before it is saved, the medicine that was not added yet too.
    expect(screen.getByLabelText(words.doctor)).toHaveDisplayValue('Dr Rao');
    expect(screen.getByLabelText(words.notes)).toHaveDisplayValue('After food');
    expect(screen.getByRole('button', { name: 'Remove Medicine C' })).toBeOnTheScreen();
    expect(screen.getByLabelText(words.medicines)).toHaveDisplayValue('Medicine D');
    await press(words.save);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    const [saved] = await listPrescriptions(db, 'dadi');
    expect(saved).toMatchObject({ doctor: 'Dr Rao', visitDate: '2026-10-01', medicines: ['Medicine C', 'Medicine D'], notes: 'After food' });
    expect(await sealedPhoto(db, saved.photoPath as string)).toBe('TkVX');
    expect(await readDraft(db)).toBeNull();
  });

  it('comes back to a correction, and never loses the photo that was saved', async () => {
    await keepDraft(db, draft({ editId: id, memberId: 'papa' }));
    await reopen();

    expect(await screen.findByText(words.correct)).toBeOnTheScreen();
    expect(screen.getByLabelText(words.doctor).props.value).toBe('Dr Rao');
    await press(words.saveChanges);
    await screen.findByText(words.saved);
    expect((await getPrescription(db, id))?.photoPath).toBe(OLD_PHOTO);
  });

  it('lets an old one go when no photo is waiting', async () => {
    await keepDraft(db, draft({ at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString() }));
    await reopen();
    await waitFor(async () => expect(await readDraft(db)).toBeNull());
    expect(screen).toHavePathname('/');
  });

  it('keeps nothing once the camera or the gallery has come back', async () => {
    await open('/prescription/new?memberId=papa');
    await fireEvent.changeText(await screen.findByLabelText(words.doctor), 'Dr Rao');
    let kept: RxDraft | null = null;
    mockPicker.gallery.mockImplementation(async () => {
      kept = await readDraft(db);
      return cancelled;
    });
    await press(words.choosePhoto);
    await waitFor(async () => expect(await readDraft(db)).toBeNull());
    expect(kept).toMatchObject({ memberId: 'papa', doctor: 'Dr Rao', editId: null });
  });
});
