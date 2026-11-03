/** @jest-environment node */
// The client that sends one photo to read-prescription: the photo is made smaller first, the daily
// limit is told apart, and no failure carries the photo. Nothing here touches the network.

import { ImageManipulator } from 'expo-image-manipulator';

import { AiLimitError } from '../../src/ai/aiLimit';
import { getSupabase, readCachedUserId } from '../../src/auth/supabase';
import { readPrescription } from '../../src/prescriptions/rxClient';
import { deleted, files, resetFiles } from '../export/fakeFileSystem';

jest.mock('../../src/auth/supabase', () => ({ getSupabase: jest.fn(), readCachedUserId: jest.fn() }));

jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
const SMALLER = 'file:///cache/ImageManipulator/smaller.jpg';
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: jest.fn(() => ({
      renderAsync: async () => ({
        saveAsync: async () => {
          const { files: made } = jest.requireActual('../export/fakeFileSystem');
          made.add('file:///cache/ImageManipulator/smaller.jpg');
          return { uri: 'file:///cache/ImageManipulator/smaller.jpg', base64: 'QUJD', width: 1200, height: 1600 };
        },
      }),
    })),
  },
}));

const invoke = jest.fn();
const READING = { doctor: 'Dr. Mehta', visitDate: '2026-10-20', medicines: ['Dolo'] };

beforeEach(() => {
  jest.clearAllMocks();
  resetFiles();
  jest.mocked(getSupabase).mockReturnValue({ functions: { invoke } } as unknown as ReturnType<typeof getSupabase>);
  jest.mocked(readCachedUserId).mockResolvedValue('user-1');
  invoke.mockResolvedValue({ data: { reading: READING }, error: null });
});

it('loads the photo at most 1600 pixels on a side, once, and sends it as a JPEG', async () => {
  await expect(readPrescription('file:///photo.jpg')).resolves.toEqual(READING);
  expect(jest.mocked(ImageManipulator.manipulate)).toHaveBeenCalledTimes(1);
  expect(jest.mocked(ImageManipulator.manipulate)).toHaveBeenCalledWith('file:///photo.jpg', { maxWidth: 1600, maxHeight: 1600 });
  expect(invoke).toHaveBeenCalledWith('read-prescription', { body: { mimeType: 'image/jpeg', data: 'QUJD' } });
});

it('deletes the smaller copy it made, whether the read worked or not', async () => {
  await readPrescription('file:///photo.jpg');
  expect(deleted).toContain(SMALLER);

  invoke.mockRejectedValue(new Error('offline'));
  await readPrescription('file:///photo.jpg').catch(() => undefined);
  expect(files.has(SMALLER)).toBe(false);
});

it('tells the daily limit apart', async () => {
  const context = { status: 429, clone: () => ({ json: async () => ({ error: 'daily limit' }) }) };
  invoke.mockResolvedValue({ data: null, error: { context } });
  await expect(readPrescription('file:///photo.jpg')).rejects.toBeInstanceOf(AiLimitError);
});

it('fails plainly, sending nothing, when no one is signed in', async () => {
  jest.mocked(readCachedUserId).mockResolvedValue(null);
  await expect(readPrescription('file:///photo.jpg')).rejects.toThrow('The prescription could not be read.');
  expect(invoke).not.toHaveBeenCalled();
});

it('fails plainly on a reply of the wrong shape', async () => {
  invoke.mockResolvedValue({ data: { reading: { doctor: 'x' } }, error: null });
  await expect(readPrescription('file:///photo.jpg')).rejects.toThrow('The prescription could not be read.');
});
