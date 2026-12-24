/** @jest-environment node */
// Photos of prescriptions that the camera or the resizer left in the phone's cache, as happens when
// Android closes Sukoon while the camera is open.

import { sweepPickerCache } from '../../src/prescriptions/photos';
import { files, modified, resetFiles, stuck, unlistable } from './fakeFileSystem';

jest.mock('expo-file-system', () => jest.requireActual('./fakeFileSystem').fileSystemMock);
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));

const NOW = new Date(2026, 11, 24, 12, 0);
const HOUR = 60 * 60 * 1000;
const CAMERA = 'file:///cache/ImagePicker/a.jpg';
const SMALLER = 'file:///cache/ImageManipulator/b.jpg';
const REPORT = 'file:///cache/Print/report.pdf';

const put = (uri: string, hoursAgo: number) => {
  files.add(uri);
  modified.set(uri, NOW.getTime() - hoursAgo * HOUR);
};

beforeEach(resetFiles);

describe('sweepPickerCache', () => {
  it('deletes photos left for over an hour, in those two folders only', () => {
    put(CAMERA, 2);
    put(SMALLER, 30);
    put(REPORT, 30);

    sweepPickerCache(NOW);

    expect([...files]).toEqual([REPORT]);
  });

  it('leaves a photo that is being picked right now', () => {
    put(CAMERA, 0.2);
    sweepPickerCache(NOW);
    expect(files.has(CAMERA)).toBe(true);
  });

  it('takes everything at sign-out', () => {
    put(CAMERA, 0);
    files.add(SMALLER); // its age is not known
    sweepPickerCache(NOW, 0);
    expect(files.size).toBe(0);
  });

  it('never throws, and still clears the rest', () => {
    put(CAMERA, 2);
    put(SMALLER, 2);
    unlistable.add('file:///cache/ImagePicker');
    sweepPickerCache(NOW);
    expect([...files]).toEqual([CAMERA]);
    unlistable.clear();
    stuck.add(CAMERA);
    expect(() => sweepPickerCache(NOW)).not.toThrow();
  });
});
