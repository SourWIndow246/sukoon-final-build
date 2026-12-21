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
import {
  BAD_DATE,
  CAMERA_REFUSED,
  CHOOSE_MEMBER,
  CHOOSE_PHOTO,
  DOCTOR,
  MEDICINES,
  NO_MEMBERS,
  NOTES,
  PHOTO,
  PHOTO_FAILED,
  REMOVE_PHOTO,
  SAVE,
  SAVED,
  SAVE_FAILED,
  TAKE_PHOTO,
  VISIT_DATE,
  WHO_FOR,
} from '../../src/prescriptions/prescriptionCopy';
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
  await screen.findByText(WHO_FOR);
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

    await press(SAVE);
    expect(await screen.findByText(CHOOSE_MEMBER)).toBeOnTheScreen();
    expect(await listPrescriptions(db, 'papa')).toEqual([]);

    await fireEvent.press(chip('Papa'));
    expect(screen.queryByText(CHOOSE_MEMBER)).not.toBeOnTheScreen();

    await type(VISIT_DATE, '31/02/2026');
    await press(SAVE);
    expect(await screen.findByText(BAD_DATE)).toBeOnTheScreen();
    expect(screen.getByText(WHO_FOR)).toBeOnTheScreen();
    expect(await listPrescriptions(db, 'papa')).toEqual([]);

    await type(VISIT_DATE, '');
    expect(screen.getByText(BAD_DATE)).toBeOnTheScreen();

    await type(VISIT_DATE, visitDateText(daysAgo(3)));
    expect(screen.queryByText(BAD_DATE)).not.toBeOnTheScreen();
    await press(SAVE);

    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
    expect(await listPrescriptions(db, 'papa')).toHaveLength(1);
  });

  it('refuses a date in the future', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));

    await type(VISIT_DATE, '01/01/2099');
    await press(SAVE);

    expect(await screen.findByText(BAD_DATE)).toBeOnTheScreen();
    expect(await listPrescriptions(db, 'papa')).toEqual([]);
  });

  it('starts the date as today, written DD/MM/YYYY', async () => {
    await seedFamily();
    await openForm();

    expect(screen.getByLabelText(VISIT_DATE).props.value).toBe(visitDateText(new Date()));
  });

  it('preselects the member when there is only one', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62, face: 2 }));
    await openForm();

    expect(chip('Papa')).toBeSelected();
    await press(SAVE);

    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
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

    expect(await screen.findByText(NO_MEMBERS)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: SAVE })).not.toBeOnTheScreen();
  });
});

describe('Add a prescription: saving', () => {
  it('saves doctor, date, medicines and notes, then shows "Prescription saved" and goes back', async () => {
    await seedFamily();
    await openForm();
    const visit = daysAgo(10);

    await fireEvent.press(chip('Dadi'));
    await type(DOCTOR, 'Dr Mehta');
    await type(VISIT_DATE, visitDateText(visit));
    await type(MEDICINES, 'Paracetamol');
    await press('Add');
    await type(MEDICINES, 'Cetirizine');
    await press('Add');
    await type(NOTES, 'Come back in a week');
    await press(SAVE);

    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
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
    await type(MEDICINES, 'Paracetamol');
    await press('Add');
    await type(MEDICINES, '  Cetirizine ');

    await press(SAVE);

    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].medicines).toEqual(['Paracetamol', 'Cetirizine']);
  });

  it('a pending draft that repeats an added medicine is not saved twice', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    await type(MEDICINES, 'Paracetamol');
    await press('Add');
    await type(MEDICINES, 'paracetamol');

    await press(SAVE);

    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].medicines).toEqual(['Paracetamol']);
  });

  it('a medicine added and then cleared from the box is saved once, and a blank draft adds nothing', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    await type(MEDICINES, 'Paracetamol');
    await press('Add');
    await type(MEDICINES, '   ');

    await press(SAVE);

    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].medicines).toEqual(['Paracetamol']);
  });

  it('saves a date typed with Devanagari digits', async () => {
    await seedFamily();
    await openForm();

    await fireEvent.press(chip('Papa'));
    await type(VISIT_DATE, '१२/०१/२०२६');
    await press(SAVE);

    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].visitDate).toBe('2026-01-12');
  });

  it('saves with only the member and the date', async () => {
    await seedFamily();
    await openForm();

    await fireEvent.press(chip('Papa'));
    await press(SAVE);

    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
    expect(await listPrescriptions(db, 'papa')).toMatchObject([{ doctor: '', medicines: [], notes: '', photoPath: null }]);
  });

  it('a failed save keeps everything typed and shows SAVE_FAILED', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    await type(DOCTOR, 'Dr Rao');
    await type(MEDICINES, 'Cetirizine');
    await press('Add');
    await type(NOTES, 'After food');
    mockPicker.launchImageLibraryAsync.mockResolvedValue(picked(PICKED));
    await press(CHOOSE_PHOTO);
    await screen.findByLabelText(PHOTO);
    const photo = copied[0][1];

    const run = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation((sql, args) =>
      /INSERT INTO prescriptions/.test(sql) ? Promise.reject(new Error('SQLITE_FULL')) : run(sql, args),
    );
    await press(SAVE);

    expect(await screen.findByText(SAVE_FAILED)).toBeOnTheScreen();
    expect(screen.queryByText(SAVED)).not.toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).not.toBeOnTheScreen();
    expect(chip('Papa')).toBeSelected();
    expect(screen.getByLabelText(DOCTOR).props.value).toBe('Dr Rao');
    expect(screen.getByLabelText(NOTES).props.value).toBe('After food');
    expect(screen.getByRole('button', { name: 'Remove Cetirizine' })).toBeOnTheScreen();
    expect(screen.getByLabelText(PHOTO)).toBeOnTheScreen();
    expect(files.has(photo)).toBe(true); // the photo is still there to try again with
    expect(screen).toHavePathname('/prescription/new');

    // Trying again, once the problem has passed, saves it all.
    jest.restoreAllMocks();
    await press(SAVE);
    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
    expect(screen.queryByText(SAVE_FAILED)).not.toBeOnTheScreen();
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

    await press(CHOOSE_PHOTO);

    const image = await screen.findByLabelText(PHOTO);
    expect(copied).toHaveLength(1);
    const [from, to] = copied[0];
    expect(from).toBe(PICKED);
    // Kept in the signed-in account's own folder.
    expect(to).toMatch(new RegExp(`^file:///data/document/prescriptions/${TEST_ACCOUNT_ID}/uuid-\\d+\\.jpg$`));
    expect(image.props.source).toEqual({ uri: to });
    expect(mockPicker.launchImageLibraryAsync).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ['images'], quality: 0.7 }),
    );

    await press(REMOVE_PHOTO);

    expect(screen.queryByLabelText(PHOTO)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: REMOVE_PHOTO })).not.toBeOnTheScreen();
    expect(deleted).toEqual([PICKED, to]); // neither the picker's copy nor the form's lingers
    expect(screen.getByRole('button', { name: CHOOSE_PHOTO })).toBeOnTheScreen();
  });

  it('takes a photo with the camera, scaled by the picker', async () => {
    await seedFamily();
    await openForm();
    mockPicker.launchCameraAsync.mockResolvedValue(picked(PICKED));

    await press(TAKE_PHOTO);

    expect(await screen.findByLabelText(PHOTO)).toBeOnTheScreen();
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
    await press(CHOOSE_PHOTO);
    await screen.findByLabelText(PHOTO);
    const [, to] = copied[0];

    await press(SAVE);

    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].photoPath).toBe(to);
    expect(await sealedPhoto(db, to)).toBe('UEhPVE8=');
    expect(deleted).toEqual([PICKED, to]); // sealed in the database, so no plain file is left
  });

  it('choosing another photo replaces the first and deletes its copy', async () => {
    await seedFamily();
    await openForm();
    mockPicker.launchImageLibraryAsync.mockResolvedValueOnce(picked(PICKED));
    await press(CHOOSE_PHOTO);
    await screen.findByLabelText(PHOTO);
    mockPicker.launchImageLibraryAsync.mockResolvedValueOnce(picked(OTHER_PICKED));

    await press(CHOOSE_PHOTO);

    await waitFor(() => expect(copied).toHaveLength(2));
    await waitFor(() => expect(screen.getByLabelText(PHOTO).props.source).toEqual({ uri: copied[1][1] }));
    expect(deleted).toEqual([PICKED, OTHER_PICKED, copied[0][1]]);
  });

  it('cancelling the picker changes nothing', async () => {
    await seedFamily();
    await openForm();
    await type(DOCTOR, 'Dr Rao');

    await press(CHOOSE_PHOTO);
    await press(TAKE_PHOTO);

    expect(mockPicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);
    expect(mockPicker.launchCameraAsync).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText(PHOTO)).not.toBeOnTheScreen();
    expect(screen.queryByText(CAMERA_REFUSED)).not.toBeOnTheScreen();
    expect(screen.queryByText(PHOTO_FAILED)).not.toBeOnTheScreen();
    expect(copied).toEqual([]);
    expect(screen.getByLabelText(DOCTOR).props.value).toBe('Dr Rao');
    expect(screen.getByRole('button', { name: CHOOSE_PHOTO })).toBeOnTheScreen();
  });

  it('a refused camera permission shows CAMERA_REFUSED and the form still saves without a photo', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    mockPicker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false });

    await press(TAKE_PHOTO);

    expect(await screen.findByText(CAMERA_REFUSED)).toBeOnTheScreen();
    expect(mockPicker.launchCameraAsync).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(PHOTO)).not.toBeOnTheScreen();

    // The gallery still works after the camera said no.
    mockPicker.launchImageLibraryAsync.mockResolvedValue(picked(PICKED));
    await press(CHOOSE_PHOTO);
    expect(await screen.findByLabelText(PHOTO)).toBeOnTheScreen();
    expect(screen.queryByText(CAMERA_REFUSED)).not.toBeOnTheScreen();
    await press(REMOVE_PHOTO);

    await press(SAVE);

    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
    expect((await listPrescriptions(db, 'papa'))[0].photoPath).toBeNull();
  });

  it('says so, and stays usable, when the photo cannot be kept', async () => {
    await seedFamily();
    await openForm();
    await fireEvent.press(chip('Papa'));
    uncopyable.add(PICKED);
    mockPicker.launchImageLibraryAsync.mockResolvedValue(picked(PICKED));

    await press(CHOOSE_PHOTO);

    expect(await screen.findByText(PHOTO_FAILED)).toBeOnTheScreen();
    expect(screen.queryByLabelText(PHOTO)).not.toBeOnTheScreen();
    await press(SAVE);
    expect(await screen.findByText(SAVED)).toBeOnTheScreen();
  });

  it('says so, and stays usable, when the picker itself fails', async () => {
    await seedFamily();
    await openForm();
    mockPicker.launchImageLibraryAsync.mockRejectedValue(new Error('no activity'));

    await press(CHOOSE_PHOTO);

    expect(await screen.findByText(PHOTO_FAILED)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: CHOOSE_PHOTO })).toBeOnTheScreen();
  });

  it('deletes the photo copy when the form is left without saving', async () => {
    await seedFamily();
    await openForm();
    mockPicker.launchImageLibraryAsync.mockResolvedValue(picked(PICKED));
    await press(CHOOSE_PHOTO);
    await screen.findByLabelText(PHOTO);
    const [, to] = copied[0];

    await act(async () => {
      router.back();
    });

    await waitFor(() => expect(screen.getByText('Start stand-in')).toBeOnTheScreen());
    expect(deleted).toEqual([PICKED, to]);
    expect(files.has(to)).toBe(false);
  });
});
