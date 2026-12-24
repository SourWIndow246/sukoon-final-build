// The "Add a prescription" form, run for real: real expo-router navigation, the real kit and a real
// in-memory database. The picker and the phone's file storage are pretend (see fakeFileSystem), so
// the tests act the way a person would (choose, type, tap) and check the screen, the files and
// what ended up in the database.

import { Text as NativeText } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import PrescriptionNew from '../../app/prescription/new';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { listPrescriptions } from '../../src/db/prescriptions';
import { sealedPhoto } from '../../src/prescriptions/photos';
import { prescriptionCopy } from '../../src/prescriptions/prescriptionCopy';
import { visitDateText } from '../../src/prescriptions/visitDate';
import { member } from '../db/fixtures';
import { contents, copied, deleted, files, resetFiles, uncopyable } from '../export/fakeFileSystem';
import { TEST_ACCOUNT_ID, closeDb, freshDb } from './../screens/currentDb';
import { renderScreens } from './../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

const mockPicker = {
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
};
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: (...args: unknown[]) => mockPicker.requestCameraPermissionsAsync(...args),
  launchCameraAsync: (...args: unknown[]) => mockPicker.launchCameraAsync(...args),
  launchImageLibraryAsync: (...args: unknown[]) => mockPicker.launchImageLibraryAsync(...args),
}));

const words = prescriptionCopy('English');
let db: OpenDb;

const PICKED = 'file:///cache/ImagePicker/picked.jpg';
const OTHER_PICKED = 'file:///cache/ImagePicker/other.jpg';

const picked = (uri: string) => ({ canceled: false, assets: [{ uri }] });
const cancelled = { canceled: true, assets: null };

// A date that is certainly in the past, whatever the clock says, written the way people type it.
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
const isoOf = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function Start() {
  return <NativeText>Start stand-in</NativeText>;
}
const routes = { index: Start, 'prescription/new': PrescriptionNew };

/** Open the form on top of a screen to go back to, the way the Care chat tab does. */
async function openForm(query = '') {
  await renderScreens(routes, '/');
  await screen.findByText('Start stand-in');
  await act(async () => {
    router.push(`/prescription/new${query}`);
  });
  await screen.findByText(words.whoFor);
}

const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const chip = (name: string) => screen.getByRole('button', { name });

async function seedFamily() {
  await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62, face: 2 }));
  await saveMember(db, member({ id: 'dadi', name: 'Dadi', age: 84, face: 7 }));
}

beforeEach(async () => {
  db = await freshDb();
  resetFiles();
  files.add(PICKED);
  contents.set(PICKED, 'UEhPVE8=');
  files.add(OTHER_PICKED);
  mockPicker.requestCameraPermissionsAsync.mockReset().mockResolvedValue({ granted: true });
  mockPicker.launchCameraAsync.mockReset().mockResolvedValue(cancelled);
  mockPicker.launchImageLibraryAsync.mockReset().mockResolvedValue(cancelled);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Add a prescription: choosing who and checking the date', () => {
  it('Save is refused until a member is chosen and the date is valid, with the reason under the field', async () => {
    await seedFamily();
    await openForm();

    await press(words.save);
    expect(await screen.findByText(words.chooseMember)).toBeOnTheScreen();
    expect(await listPrescriptions(db, 'papa')).toEqual([]);

    await fireEvent.press(chip('Papa'));
    expect(screen.queryByText(words.chooseMember)).not.toBeOnTheScreen();

    await type(words.date, '31/02/2026');
    await press(words.save);
    expect(await screen.findByText(words.badDate)).toBeOnTheScreen();
    expect(screen.getByText(words.whoFor)).toBeOnTheScreen();
    expect(await listPrescriptions(db, 'papa')).toEqual([]);

    await type(words.date, '');
    expect(screen.getByText(words.badDate)).toBeOnTheScreen();

    await type(words.date, visitDateText(daysAgo(3)));
    expect(screen.queryByText(words.badDate)).not.toBeOnTheScreen();
    await press(words.save);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect(await listPrescriptions(db, 'papa')).toHaveLength(1);
  });

  it('refuses a date in the future', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));

    await type(words.date, '01/01/2099');
    await press(words.save);

    expect(await screen.findByText(words.badDate)).toBeOnTheScreen();
    expect(await listPrescriptions(db, 'papa')).toEqual([]);
  });

  it('starts the date as today, written DD/MM/YYYY', async () => {
    await seedFamily();
    await openForm();

    expect(screen.getByLabelText(words.date).props.value).toBe(visitDateText(new Date()));
  });

  it('preselects the member when there is only one', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62, face: 2 }));
    await openForm();

    expect(chip('Papa')).toBeSelected();
    await press(words.save);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect(await listPrescriptions(db, 'papa')).toHaveLength(1);
  });

  it('leaves everybody unchosen when there are several', async () => {
    await seedFamily();
    await openForm();

    expect(chip('Papa')).not.toBeSelected();
    expect(chip('Dadi')).not.toBeSelected();
  });

  it('preselects the member named in the link', async () => {
    await seedFamily();
    await openForm('?memberId=dadi');

    expect(chip('Dadi')).toBeSelected();
    expect(chip('Papa')).not.toBeSelected();
  });

  it('ignores a link naming somebody who is not in the family', async () => {
    await seedFamily();
    await openForm('?memberId=nobody');

    expect(chip('Papa')).not.toBeSelected();
    expect(chip('Dadi')).not.toBeSelected();
  });

  it('says to add a family member first when there is nobody to choose', async () => {
    await renderScreens(routes, '/');
    await screen.findByText('Start stand-in');
    await act(async () => {
      router.push('/prescription/new');
    });

    expect(await screen.findByText(words.noMembers)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: words.save })).not.toBeOnTheScreen();
  });
});

describe('Add a prescription: saving', () => {
  it('saves doctor, date, medicines and notes, then shows "Prescription saved" and goes back', async () => {
    await seedFamily();
    await openForm();
    const visit = daysAgo(10);

    await fireEvent.press(chip('Dadi'));
    await type(words.doctor, 'Dr Mehta');
    await type(words.date, visitDateText(visit));
    await type(words.medicines, 'Paracetamol');
    await press('Add');
    await type(words.medicines, 'Cetirizine');
    await press('Add');
    await type(words.notes, 'Come back in a week');
    await press(words.save);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(screen.getByText('Start stand-in')).toBeOnTheScreen();

    expect(await listPrescriptions(db, 'papa')).toEqual([]);
    const [saved] = await listPrescriptions(db, 'dadi');
    expect(saved).toMatchObject({
      memberId: 'dadi',
      visitDate: isoOf(visit),
      doctor: 'Dr Mehta',
      medicines: ['Paracetamol', 'Cetirizine'],
      notes: 'Come back in a week',
      photoPath: null,
    });
  });

  it('a medicine typed but not added is saved too', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    await type(words.medicines, 'Paracetamol');
    await press('Add');
    await type(words.medicines, '  Cetirizine ');

    await press(words.save);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].medicines).toEqual(['Paracetamol', 'Cetirizine']);
  });

  it('a pending draft that repeats an added medicine is not saved twice', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    await type(words.medicines, 'Paracetamol');
    await press('Add');
    await type(words.medicines, 'paracetamol');

    await press(words.save);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].medicines).toEqual(['Paracetamol']);
  });

  it('a medicine added and then cleared from the box is saved once, and a blank draft adds nothing', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    await type(words.medicines, 'Paracetamol');
    await press('Add');
    await type(words.medicines, '   ');

    await press(words.save);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].medicines).toEqual(['Paracetamol']);
  });

  it('saves a date typed with Devanagari digits', async () => {
    await seedFamily();
    await openForm();

    await fireEvent.press(chip('Papa'));
    await type(words.date, '१२/०१/२०२६');
    await press(words.save);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].visitDate).toBe('2026-01-12');
  });

  it('saves with only the member and the date', async () => {
    await seedFamily();
    await openForm();

    await fireEvent.press(chip('Papa'));
    await press(words.save);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect(await listPrescriptions(db, 'papa')).toMatchObject([{ doctor: '', medicines: [], notes: '', photoPath: null }]);
  });

  it('a failed save keeps everything typed and says it was not saved', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    await type(words.doctor, 'Dr Rao');
    await type(words.medicines, 'Cetirizine');
    await press('Add');
    await type(words.notes, 'After food');
    mockPicker.launchImageLibraryAsync.mockResolvedValue(picked(PICKED));
    await press(words.choosePhoto);
    await screen.findByLabelText(words.photo);
    const photo = copied[0][1];

    const run = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation((sql, args) =>
      /INSERT INTO prescriptions/.test(sql) ? Promise.reject(new Error('SQLITE_FULL')) : run(sql, args),
    );
    await press(words.save);

    expect(await screen.findByText(words.saveFailed)).toBeOnTheScreen();
    expect(screen.queryByText(words.saved)).not.toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).not.toBeOnTheScreen();
    expect(chip('Papa')).toBeSelected();
    expect(screen.getByLabelText(words.doctor).props.value).toBe('Dr Rao');
    expect(screen.getByLabelText(words.notes).props.value).toBe('After food');
    expect(screen.getByRole('button', { name: 'Remove Cetirizine' })).toBeOnTheScreen();
    expect(screen.getByLabelText(words.photo)).toBeOnTheScreen();
    expect(files.has(photo)).toBe(true); // the photo is still there to try again with
    expect(screen).toHavePathname('/prescription/new');

    // Trying again, once the problem has passed, saves it all.
    jest.restoreAllMocks();
    await press(words.save);
    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect(screen.queryByText(words.saveFailed)).not.toBeOnTheScreen();
    const [saved] = await listPrescriptions(db, 'papa');
    expect(saved).toMatchObject({ doctor: 'Dr Rao', medicines: ['Cetirizine'], notes: 'After food', photoPath: photo });
    // Sealed in the database, and no plain file left.
    expect(await sealedPhoto(db, photo)).toBe('UEhPVE8=');
    expect(files.has(photo)).toBe(false);
  });
});

describe('Add a prescription: the photo', () => {
  it('a picked photo is copied with savePhoto and shown; Remove photo clears it', async () => {
    await seedFamily();
    await openForm();
    mockPicker.launchImageLibraryAsync.mockResolvedValue(picked(PICKED));

    await press(words.choosePhoto);

    const image = await screen.findByLabelText(words.photo);
    expect(copied).toHaveLength(1);
    const [from, to] = copied[0];
    expect(from).toBe(PICKED);
    // Kept in the signed-in account's own folder.
    expect(to).toMatch(new RegExp(`^file:///data/document/prescriptions/${TEST_ACCOUNT_ID}/uuid-\\d+\\.jpg$`));
    expect(image.props.source).toEqual({ uri: to });
    expect(mockPicker.launchImageLibraryAsync).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ['images'], quality: 0.7 }),
    );

    await press(words.removePhoto);

    expect(screen.queryByLabelText(words.photo)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: words.removePhoto })).not.toBeOnTheScreen();
    expect(deleted).toEqual([PICKED, to]); // neither the picker's copy nor the form's lingers
    expect(screen.getByRole('button', { name: words.choosePhoto })).toBeOnTheScreen();
  });

  it('takes a photo with the camera, scaled by the picker', async () => {
    await seedFamily();
    await openForm();
    mockPicker.launchCameraAsync.mockResolvedValue(picked(PICKED));

    await press(words.takePhoto);

    expect(await screen.findByLabelText(words.photo)).toBeOnTheScreen();
    expect(mockPicker.requestCameraPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(mockPicker.launchCameraAsync).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ['images'], quality: 0.7 }),
    );
    expect(copied).toHaveLength(1);
  });

  it('saves the photo path with the prescription', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    mockPicker.launchImageLibraryAsync.mockResolvedValue(picked(PICKED));
    await press(words.choosePhoto);
    await screen.findByLabelText(words.photo);
    const [, to] = copied[0];

    await press(words.save);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].photoPath).toBe(to);
    expect(await sealedPhoto(db, to)).toBe('UEhPVE8=');
    expect(deleted).toEqual([PICKED, to]); // sealed in the database, so no plain file is left
  });

  it('choosing another photo replaces the first and deletes its copy', async () => {
    await seedFamily();
    await openForm();
    mockPicker.launchImageLibraryAsync.mockResolvedValueOnce(picked(PICKED));
    await press(words.choosePhoto);
    await screen.findByLabelText(words.photo);
    mockPicker.launchImageLibraryAsync.mockResolvedValueOnce(picked(OTHER_PICKED));

    await press(words.choosePhoto);

    await waitFor(() => expect(copied).toHaveLength(2));
    await waitFor(() => expect(screen.getByLabelText(words.photo).props.source).toEqual({ uri: copied[1][1] }));
    expect(deleted).toEqual([PICKED, OTHER_PICKED, copied[0][1]]);
  });

  it('cancelling the picker changes nothing', async () => {
    await seedFamily();
    await openForm();
    await type(words.doctor, 'Dr Rao');

    await press(words.choosePhoto);
    await press(words.takePhoto);

    expect(mockPicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);
    expect(mockPicker.launchCameraAsync).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText(words.photo)).not.toBeOnTheScreen();
    expect(screen.queryByText(words.cameraRefused)).not.toBeOnTheScreen();
    expect(screen.queryByText(words.photoFailed)).not.toBeOnTheScreen();
    expect(copied).toEqual([]);
    expect(screen.getByLabelText(words.doctor).props.value).toBe('Dr Rao');
    expect(screen.getByRole('button', { name: words.choosePhoto })).toBeOnTheScreen();
  });

  it('a refused camera permission shows CAMERA_REFUSED and the form still saves without a photo', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    mockPicker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false });

    await press(words.takePhoto);

    expect(await screen.findByText(words.cameraRefused)).toBeOnTheScreen();
    expect(mockPicker.launchCameraAsync).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(words.photo)).not.toBeOnTheScreen();

    // The gallery still works after the camera said no.
    mockPicker.launchImageLibraryAsync.mockResolvedValue(picked(PICKED));
    await press(words.choosePhoto);
    expect(await screen.findByLabelText(words.photo)).toBeOnTheScreen();
    expect(screen.queryByText(words.cameraRefused)).not.toBeOnTheScreen();
    await press(words.removePhoto);

    await press(words.save);

    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].photoPath).toBeNull();
  });

  it('says so, and stays usable, when the photo cannot be kept', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    uncopyable.add(PICKED);
    mockPicker.launchImageLibraryAsync.mockResolvedValue(picked(PICKED));

    await press(words.choosePhoto);

    expect(await screen.findByText(words.photoFailed)).toBeOnTheScreen();
    expect(screen.queryByLabelText(words.photo)).not.toBeOnTheScreen();
    await press(words.save);
    expect(await screen.findByText(words.saved)).toBeOnTheScreen();
  });

  it('says so, and stays usable, when the picker itself fails', async () => {
    await seedFamily();
    await openForm();
    mockPicker.launchImageLibraryAsync.mockRejectedValue(new Error('no activity'));

    await press(words.choosePhoto);

    expect(await screen.findByText(words.photoFailed)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: words.choosePhoto })).toBeOnTheScreen();
  });

  it('deletes the photo copy when the form is left without saving', async () => {
    await seedFamily();
    await openForm();
    mockPicker.launchImageLibraryAsync.mockResolvedValue(picked(PICKED));
    await press(words.choosePhoto);
    await screen.findByLabelText(words.photo);
    const [, to] = copied[0];

    await act(async () => {
      router.back();
    });

    await waitFor(() => expect(screen.getByText('Start stand-in')).toBeOnTheScreen());
    expect(deleted).toEqual([PICKED, to]);
    expect(files.has(to)).toBe(false);
  });
});
