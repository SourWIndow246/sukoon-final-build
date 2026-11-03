/** @jest-environment node */
// The client that sends one photo to read-prescription: the photo is made smaller first, the daily
// limit is told apart, and no failure carries the photo. Nothing here touches the network.

import { ImageManipulator } from 'expo-image-manipulator';

import { AiLimitError } from '../../src/ai/aiLimit';
import { getSupabase, readCachedUserId } from '../../src/auth/supabase';
import { readPrescription } from '../../src/prescriptions/rxClient';

jest.mock('../../src/auth/supabase', () => ({ getSupabase: jest.fn(), readCachedUserId: jest.fn() }));

const mockResize = jest.fn();
let mockSize = { width: 3000, height: 4000 };
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: jest.fn(() => ({
      resize: (...args: unknown[]) => mockResize(...args),
      renderAsync: async () => ({ ...mockSize, saveAsync: async () => ({ base64: 'QUJD' }) }),
    })),
  },
}));

const invoke = jest.fn();
const READING = { doctor: 'Dr. Mehta', visitDate: '2026-10-20', medicines: ['Dolo'] };

beforeEach(() => {
  jest.clearAllMocks();
  mockSize = { width: 3000, height: 4000 };
  jest.mocked(getSupabase).mockReturnValue({ functions: { invoke } } as unknown as ReturnType<typeof getSupabase>);
  jest.mocked(readCachedUserId).mockResolvedValue('user-1');
  invoke.mockResolvedValue({ data: { reading: READING }, error: null });
});

it('sends the photo as a smaller JPEG and returns the reading', async () => {
  await expect(readPrescription('file:///photo.jpg')).resolves.toEqual(READING);
  expect(mockResize).toHaveBeenCalledWith({ height: 1600 });
  expect(invoke).toHaveBeenCalledWith('read-prescription', { body: { mimeType: 'image/jpeg', data: 'QUJD' } });
  expect(jest.mocked(ImageManipulator.manipulate)).toHaveBeenCalledWith('file:///photo.jpg');
});

it('does not make a small photo bigger', async () => {
  mockSize = { width: 1200, height: 900 };
  await readPrescription('file:///photo.jpg');
  expect(mockResize).not.toHaveBeenCalled();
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
