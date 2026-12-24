// Settings: Backup. Making a locked backup file and sharing it, then opening one with its password
// and replacing the phone's data after RESTORE is typed. Real database and real lock (with fewer
// rounds, for speed); the share sheet, the file picker and the phone's storage are pretend.

import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import {
  BACKUP_MADE,
  LOCK_AND_SHARE,
  MAKE_BACKUP,
  OPEN_BACKUP,
  PASSWORD,
  PASSWORD_AGAIN,
  PASSWORD_MISMATCH,
  PASSWORD_SHORT,
  RESTORE_BACKUP,
  RESTORE_CONFIRM,
  RESTORED,
  RESTORE_WORD,
  WRONG_PASSWORD,
} from '../../src/backup/backupCopy';
import type { OpenDb } from '../../src/db/Db';
import { listMembers, saveMember } from '../../src/db/members';
import { getSetting, setSetting } from '../../src/db/settings';
import { member } from '../db/fixtures';
import { contents, files, resetFiles } from '../export/fakeFileSystem';
import { closeDb, freshDb } from '../screens/currentDb';
import { layoutIn, renderScreens, tabRoutes } from '../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('../../src/auth/SessionProvider', () => ({
  useSession: () => ({ userId: 'user-1', loading: false, signOut: jest.fn() }),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined) }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-crypto', () => ({
  randomUUID: () => (jest.requireActual('node:crypto') as typeof import('node:crypto')).randomUUID(),
  getRandomBytes: (n: number) => new Uint8Array((jest.requireActual('node:crypto') as typeof import('node:crypto')).randomBytes(n)),
}));
// The real lock, with fewer rounds so the test does not wait seconds for each key.
jest.mock('../../src/backup/envelope', () => {
  const actual = jest.requireActual('../../src/backup/envelope');
  return { ...actual, sealBackup: (json: string, password: string, options: object) => actual.sealBackup(json, password, { ...options, iterations: 1000 }) };
});

let db: OpenDb;
const share = jest.mocked(Sharing.shareAsync);
const picker = jest.mocked(DocumentPicker.getDocumentAsync);

async function openSettings() {
  await renderScreens({ ...tabRoutes, _layout: layoutIn('English') }, '/settings');
  await screen.findByRole('header', { name: 'Settings' });
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

/** Make a backup through the screen and return the file's text. */
async function makeBackup(password: string): Promise<string> {
  await press(MAKE_BACKUP);
  await type(PASSWORD, password);
  await type(PASSWORD_AGAIN, password);
  await press(LOCK_AND_SHARE);
  await waitFor(() => expect(share).toHaveBeenCalled());
  return contents.get(share.mock.calls[0][0] as string) as string;
}

beforeEach(async () => {
  db = await freshDb();
  resetFiles();
  share.mockClear();
  picker.mockReset();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Settings: Backup', () => {
  it('asks for a password of at least 8 characters, typed the same twice', async () => {
    await openSettings();
    await press(MAKE_BACKUP);

    await type(PASSWORD, 'short');
    await type(PASSWORD_AGAIN, 'short');
    await press(LOCK_AND_SHARE);
    expect(await screen.findByText(PASSWORD_SHORT)).toBeOnTheScreen();

    await type(PASSWORD, 'long enough');
    await type(PASSWORD_AGAIN, 'long enougH');
    await press(LOCK_AND_SHARE);
    expect(await screen.findByText(PASSWORD_MISMATCH)).toBeOnTheScreen();
    expect(share).not.toHaveBeenCalled();
  });

  it('shares one locked .sukoon file that does not show the family inside', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Mohanlal' }));
    await openSettings();

    const text = await makeBackup('correct horse');

    expect(share.mock.calls[0][0]).toMatch(/\/Sukoon-backup-\d{4}-\d{2}-\d{2}\.sukoon$/);
    expect(text).toContain('"format":"sukoon-backup"');
    expect(text).not.toContain('Mohanlal');
    expect(await screen.findByText(BACKUP_MADE)).toBeOnTheScreen();
  });

  it('brings the family and the language back from a backup, after the right password and RESTORE', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Mohanlal' }));
    await openSettings();
    await setSetting(db, 'language', 'Hindi'); // in the backup, while the app speaks English
    const text = await makeBackup('correct horse');
    await setSetting(db, 'language', 'English');

    // A new phone: someone else is there, and the backup file is picked.
    await db.run('DELETE FROM members');
    await saveMember(db, member({ id: 'other', name: 'Other' }));
    files.add('file:///cache/DocumentPicker/backup.sukoon');
    contents.set('file:///cache/DocumentPicker/backup.sukoon', text);
    picker.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///cache/DocumentPicker/backup.sukoon', name: 'backup.sukoon' }] } as DocumentPicker.DocumentPickerResult);

    await press(RESTORE_BACKUP);
    await type(PASSWORD, 'wrong horse');
    await press(OPEN_BACKUP);
    expect(await screen.findByText(WRONG_PASSWORD)).toBeOnTheScreen();

    await type(PASSWORD, 'correct horse');
    await press(OPEN_BACKUP);
    await screen.findByRole('button', { name: RESTORE_CONFIRM });
    await press(RESTORE_CONFIRM);
    expect((await listMembers(db)).map((m) => m.id)).toEqual(['other']);

    await type(RESTORE_WORD, 'restore');
    await press(RESTORE_CONFIRM);

    expect(await screen.findByText(RESTORED)).toBeOnTheScreen();
    expect((await listMembers(db)).map((m) => m.name)).toEqual(['Mohanlal']);
    expect(await screen.findByRole('header', { name: 'भाषा' })).toBeOnTheScreen();
    expect(await getSetting(db, 'language')).toBe('Hindi');
  });

  it('does nothing when no file is picked', async () => {
    picker.mockResolvedValue({ canceled: true, assets: null } as DocumentPicker.DocumentPickerResult);
    await openSettings();
    await press(RESTORE_BACKUP);
    expect(screen.queryByRole('button', { name: OPEN_BACKUP })).toBeNull();
  });
});
