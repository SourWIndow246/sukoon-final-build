// Reading a prescription photo with AI, inside the real "Add a prescription" form. The network part
// (src/prescriptions/rxClient) is replaced; the consent, the filling-in and what is saved are real.

import { Text as NativeText } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import PrescriptionNew from '../../app/prescription/new';
import { AiLimitError } from '../../src/ai/aiLimit';
import { getSupabase, readCachedUserId } from '../../src/auth/supabase';
import { localDay } from '../../src/chat/engineChoice';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { listPrescriptions } from '../../src/db/prescriptions';
import { getSetting, setSetting } from '../../src/db/settings';
import { prescriptionCopy } from '../../src/prescriptions/prescriptionCopy';
import { readPrescription } from '../../src/prescriptions/rxClient';
import { rxCopy } from '../../src/prescriptions/rxCopy';
import { member } from '../db/fixtures';
import { files, resetFiles } from '../export/fakeFileSystem';
import { closeDb, freshDb } from '../screens/currentDb';
import { renderScreens } from '../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: async () => ({ granted: true }),
  launchCameraAsync: async () => ({ canceled: false, assets: [{ uri: 'file:///cache/ImagePicker/picked.jpg' }] }),
  launchImageLibraryAsync: async () => ({ canceled: true, assets: null }),
}));
jest.mock('../../src/prescriptions/rxClient', () => ({ readPrescription: jest.fn() }));
jest.mock('../../src/auth/supabase', () => ({ getSupabase: jest.fn(), readCachedUserId: jest.fn() }));

const read = jest.mocked(readPrescription);
const rx = rxCopy('English');
const words = prescriptionCopy('English');
let db: OpenDb;

function Start() {
  return <NativeText>Start stand-in</NativeText>;
}

async function openFormWithPhoto() {
  await renderScreens({ index: Start, 'prescription/new': PrescriptionNew }, '/');
  await screen.findByText('Start stand-in');
  await act(async () => {
    router.push('/prescription/new?memberId=papa');
  });
  await screen.findByText(words.whoFor);
  await fireEvent.press(screen.getByRole('button', { name: words.takePhoto }));
}

const readButton = () => screen.findByRole('button', { name: rx.read });
const field = (label: string) => screen.getByLabelText(label);

beforeEach(async () => {
  db = await freshDb();
  resetFiles();
  files.add('file:///cache/ImagePicker/picked.jpg');
  await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62 }));
  jest.mocked(getSupabase).mockReturnValue({} as ReturnType<typeof getSupabase>);
  jest.mocked(readCachedUserId).mockResolvedValue('user-1');
  read.mockReset().mockResolvedValue({ doctor: 'Dr. Mehta', visitDate: '2026-10-20', medicines: ['Dolo', 'Pan-D'] });
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Read this prescription', () => {
  it('is offered only once there is a photo', async () => {
    await openFormWithPhoto();
    expect(await readButton()).toBeOnTheScreen();
  });

  it('is not offered when it is turned off in Settings', async () => {
    await setSetting(db, 'rxReading', 'off');
    await openFormWithPhoto();
    await screen.findByLabelText(words.photo);
    expect(screen.queryByRole('button', { name: rx.read })).toBeNull();
  });

  it('is not offered when the AI cannot be reached, or is resting for the day', async () => {
    jest.mocked(readCachedUserId).mockResolvedValue(null);
    await openFormWithPhoto();
    await screen.findByLabelText(words.doctor);
    expect(screen.queryByRole('button', { name: rx.read })).toBeNull();
  });

  it('is not offered on a resting day', async () => {
    await setSetting(db, 'aiRestDay', localDay(new Date()));
    await openFormWithPhoto();
    await screen.findByLabelText(words.doctor);
    expect(screen.queryByRole('button', { name: rx.read })).toBeNull();
  });

  it('asks first, and sends nothing when the person would rather type it', async () => {
    await openFormWithPhoto();
    await fireEvent.press(await readButton());

    expect(await screen.findByText(rx.consentTitle)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: rx.notNow }));

    await waitFor(() => expect(screen.queryByText(rx.consentTitle)).toBeNull());
    expect(read).not.toHaveBeenCalled();
    // "This time" means this time: it is still offered, and it asks again.
    expect(await getSetting(db, 'rxReading')).toBeNull();
    await fireEvent.press(await readButton());
    expect(await screen.findByText(rx.consentTitle)).toBeOnTheScreen();
  });

  it('reads after Allow, filling only what is empty, and asks the person to check', async () => {
    await openFormWithPhoto();
    await fireEvent.changeText(field(words.doctor), 'Dr. Rao');
    await fireEvent.press(await readButton());
    await fireEvent.press(await screen.findByRole('button', { name: rx.allow }));

    expect(await screen.findByText(rx.check)).toBeOnTheScreen();
    expect(read).toHaveBeenCalledWith(expect.stringMatching(/\.jpg$/));
    expect(await getSetting(db, 'rxReading')).toBe('on');
    expect(field(words.doctor).props.value).toBe('Dr. Rao');
    expect(field(words.date).props.value).toBe('20/10/2026');
    // The date and the medicines say where they came from; the doctor's name was the person's own.
    expect(screen.getAllByText(rx.fromPhoto)).toHaveLength(2);
    await fireEvent.changeText(field(words.date), '19/10/2026');
    expect(screen.getAllByText(rx.fromPhoto)).toHaveLength(1);
    expect(screen.getByText('Dolo')).toBeOnTheScreen();
    expect(screen.getByText('Pan-D')).toBeOnTheScreen();
  });

  it('does not change a date the person typed', async () => {
    await setSetting(db, 'rxReading', 'on');
    await openFormWithPhoto();
    await fireEvent.changeText(field(words.date), '01/10/2026');
    await fireEvent.press(await readButton());

    await screen.findByText(rx.check);
    expect(field(words.date).props.value).toBe('01/10/2026');
    expect(field(words.doctor).props.value).toBe('Dr. Mehta');
  });

  it('says so when it could not read it, and the person can still type', async () => {
    await setSetting(db, 'rxReading', 'on');
    read.mockRejectedValue(new Error('offline'));
    await openFormWithPhoto();
    await fireEvent.press(await readButton());

    expect(await screen.findByText(rx.failed)).toBeOnTheScreen();
    expect(screen.getByLabelText(words.medicines)).toBeOnTheScreen();
  });

  it('at the daily limit, says the smart chat is resting and remembers it for today', async () => {
    await setSetting(db, 'rxReading', 'on');
    read.mockRejectedValue(new AiLimitError());
    await openFormWithPhoto();
    await fireEvent.press(await readButton());

    expect(await screen.findByText(rx.resting)).toBeOnTheScreen();
    expect(await getSetting(db, 'aiRestDay')).toBe(localDay(new Date()));
  });

  it('fills a date the person cleared', async () => {
    await setSetting(db, 'rxReading', 'on');
    await openFormWithPhoto();
    await fireEvent.changeText(field(words.date), '');
    await fireEvent.press(await readButton());

    await screen.findByText(rx.check);
    expect(field(words.date).props.value).toBe('20/10/2026');
  });

  it('drops a reading that comes back after the photo was taken again', async () => {
    await setSetting(db, 'rxReading', 'on');
    let finish: (value: Awaited<ReturnType<typeof readPrescription>>) => void = () => undefined;
    read.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    await openFormWithPhoto();
    await fireEvent.press(await readButton());

    files.add('file:///cache/ImagePicker/picked.jpg'); // the camera writes a new file each time
    await fireEvent.press(screen.getByRole('button', { name: words.takePhoto }));
    await act(async () => finish({ doctor: 'Dr. Old', visitDate: '', medicines: ['Old'] }));

    expect(field(words.doctor).props.value).toBe('');
    expect(screen.queryByText('Old')).toBeNull();
  });

  it('saves nothing until Save, even after reading', async () => {
    await setSetting(db, 'rxReading', 'on');
    await openFormWithPhoto();
    await fireEvent.press(await readButton());
    await screen.findByText(rx.check);

    expect(await listPrescriptions(db, 'papa')).toEqual([]);
  });
});
