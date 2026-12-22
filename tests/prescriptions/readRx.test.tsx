// Reading a prescription photo with AI, inside the real "Add a prescription" form. The network part
// (src/prescriptions/rxClient) is replaced; the consent, the filling-in and what is saved are real.

import { Text as NativeText } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import PrescriptionNew from '../../app/prescription/new';
import { AiLimitError } from '../../src/ai/aiLimit';
import { AI_RESTING } from '../../src/ai/aiCopy';
import { getSupabase, readCachedUserId } from '../../src/auth/supabase';
import { localDay } from '../../src/chat/engineChoice';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { listPrescriptions } from '../../src/db/prescriptions';
import { getSetting, setSetting } from '../../src/db/settings';
import { DOCTOR, MEDICINES, TAKE_PHOTO, VISIT_DATE, WHO_FOR } from '../../src/prescriptions/prescriptionCopy';
import { readPrescription } from '../../src/prescriptions/rxClient';
import { RX_ALLOW, RX_CHECK, RX_CONSENT_TITLE, RX_DECLINE, RX_FAILED, RX_READ } from '../../src/prescriptions/rxCopy';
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
  await screen.findByText(WHO_FOR);
  await fireEvent.press(screen.getByRole('button', { name: TAKE_PHOTO }));
}

const readButton = () => screen.findByRole('button', { name: RX_READ });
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

  it('is not offered when the AI cannot be reached, or is resting for the day', async () => {
    jest.mocked(readCachedUserId).mockResolvedValue(null);
    await openFormWithPhoto();
    await screen.findByLabelText(DOCTOR);
    expect(screen.queryByRole('button', { name: RX_READ })).toBeNull();
  });

  it('is not offered on a resting day', async () => {
    await setSetting(db, 'aiRestDay', localDay(new Date()));
    await openFormWithPhoto();
    await screen.findByLabelText(DOCTOR);
    expect(screen.queryByRole('button', { name: RX_READ })).toBeNull();
  });

  it('asks first, and sends nothing when the person would rather type it', async () => {
    await openFormWithPhoto();
    await fireEvent.press(await readButton());

    expect(await screen.findByText(RX_CONSENT_TITLE)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: RX_DECLINE }));

    await waitFor(async () => expect(await getSetting(db, 'rxReading')).toBe('off'));
    expect(read).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: RX_READ })).toBeNull();
  });

  it('reads after Allow, filling only what is empty, and asks the person to check', async () => {
    await openFormWithPhoto();
    await fireEvent.changeText(field(DOCTOR), 'Dr. Rao');
    await fireEvent.press(await readButton());
    await fireEvent.press(await screen.findByRole('button', { name: RX_ALLOW }));

    expect(await screen.findByText(RX_CHECK)).toBeOnTheScreen();
    expect(read).toHaveBeenCalledWith(expect.stringMatching(/\.jpg$/));
    expect(await getSetting(db, 'rxReading')).toBe('on');
    expect(field(DOCTOR).props.value).toBe('Dr. Rao');
    expect(field(VISIT_DATE).props.value).toBe('20/10/2026');
    expect(screen.getByText('Dolo')).toBeOnTheScreen();
    expect(screen.getByText('Pan-D')).toBeOnTheScreen();
  });

  it('does not change a date the person typed', async () => {
    await setSetting(db, 'rxReading', 'on');
    await openFormWithPhoto();
    await fireEvent.changeText(field(VISIT_DATE), '01/10/2026');
    await fireEvent.press(await readButton());

    await screen.findByText(RX_CHECK);
    expect(field(VISIT_DATE).props.value).toBe('01/10/2026');
    expect(field(DOCTOR).props.value).toBe('Dr. Mehta');
  });

  it('says so when it could not read it, and the person can still type', async () => {
    await setSetting(db, 'rxReading', 'on');
    read.mockRejectedValue(new Error('offline'));
    await openFormWithPhoto();
    await fireEvent.press(await readButton());

    expect(await screen.findByText(RX_FAILED)).toBeOnTheScreen();
    expect(screen.getByLabelText(MEDICINES)).toBeOnTheScreen();
  });

  it('at the daily limit, says the smart chat is resting and remembers it for today', async () => {
    await setSetting(db, 'rxReading', 'on');
    read.mockRejectedValue(new AiLimitError());
    await openFormWithPhoto();
    await fireEvent.press(await readButton());

    expect(await screen.findByText(AI_RESTING)).toBeOnTheScreen();
    expect(await getSetting(db, 'aiRestDay')).toBe(localDay(new Date()));
  });

  it('fills a date the person cleared', async () => {
    await setSetting(db, 'rxReading', 'on');
    await openFormWithPhoto();
    await fireEvent.changeText(field(VISIT_DATE), '');
    await fireEvent.press(await readButton());

    await screen.findByText(RX_CHECK);
    expect(field(VISIT_DATE).props.value).toBe('20/10/2026');
  });

  it('drops a reading that comes back after the photo was taken again', async () => {
    await setSetting(db, 'rxReading', 'on');
    let finish: (value: Awaited<ReturnType<typeof readPrescription>>) => void = () => undefined;
    read.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    await openFormWithPhoto();
    await fireEvent.press(await readButton());

    files.add('file:///cache/ImagePicker/picked.jpg'); // the camera writes a new file each time
    await fireEvent.press(screen.getByRole('button', { name: TAKE_PHOTO }));
    await act(async () => finish({ doctor: 'Dr. Old', visitDate: '', medicines: ['Old'] }));

    expect(field(DOCTOR).props.value).toBe('');
    expect(screen.queryByText('Old')).toBeNull();
  });

  it('saves nothing until Save, even after reading', async () => {
    await setSetting(db, 'rxReading', 'on');
    await openFormWithPhoto();
    await fireEvent.press(await readButton());
    await screen.findByText(RX_CHECK);

    expect(await listPrescriptions(db, 'papa')).toEqual([]);
  });
});
