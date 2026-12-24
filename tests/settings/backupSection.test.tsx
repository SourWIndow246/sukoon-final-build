// Settings: Backup. Making a locked backup file and handing it over, then opening one with its password
// and replacing the phone's data after the word is typed. Real database and real lock (with fewer
// rounds, for speed); the share sheet, the file picker and the phone's storage are pretend.

import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import * as copy from '../../src/backup/backupCopy';
import { sealBackup } from '../../src/backup/envelope';
import type { OpenDb } from '../../src/db/Db';
import { listMembers, saveMember } from '../../src/db/members';
import { addPrescription } from '../../src/db/prescriptions';
import { getSetting, setSetting } from '../../src/db/settings';
import type { Lang } from '../../src/domain/types';
import { loadSample, removeSample, smartChat } from '../../src/settings/settingsCopy';
import { tokens } from '../../src/theme/tokens';
import { member } from '../db/fixtures';
import { contents, files, resetFiles, unwritable } from '../export/fakeFileSystem';
import { closeDb, freshDb } from '../screens/currentDb';
import { layoutIn, renderScreens, tabRoutes } from '../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('../../src/auth/SessionProvider', () => ({
  useSession: () => ({ userId: 'user-1', loading: false, signOut: jest.fn() }),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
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

const PICKED = 'file:///cache/DocumentPicker/backup.sukoon';
const GOOD = 'neem chai khidki';

let db: OpenDb;
const share = jest.mocked(Sharing.shareAsync);
const picker = jest.mocked(DocumentPicker.getDocumentAsync);

async function openSettings(lang: Lang = 'English') {
  await setSetting(db, 'language', lang);
  await renderScreens({ ...tabRoutes, _layout: layoutIn(lang) }, '/settings');
  await screen.findByRole('header', { name: copy.backupTitle(lang) });
}

/** The copy in one language: `w('password')`. */
type Words = { [K in keyof typeof copy]: (typeof copy)[K] extends (lang: Lang) => string ? K : never }[keyof typeof copy];
const words = (lang: Lang) => (key: Words) => (copy[key] as (lang: Lang) => string)(lang);
const w = words('English');

const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

/** Make a backup through the screen as far as the share sheet, and return the file's text. */
async function makeBackup(password: string): Promise<string> {
  await press(w('makeBackup'));
  await type(w('password'), password);
  await type(w('passwordAgain'), password);
  await press(w('lockAndShare'));
  await screen.findByText(w('savedTitle'));
  return contents.get(share.mock.calls[0][0]) as string;
}

function putFile(text: string) {
  files.add(PICKED);
  contents.set(PICKED, text);
  picker.mockResolvedValue({ canceled: false, assets: [{ uri: PICKED, name: 'backup.sukoon' }] } as DocumentPicker.DocumentPickerResult);
}

beforeEach(async () => {
  db = await freshDb();
  resetFiles();
  share.mockReset().mockResolvedValue(undefined);
  picker.mockReset();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Settings: making a backup', () => {
  it('asks for a password of at least 8 letters, not easy to guess, typed the same twice', async () => {
    await openSettings();
    await press(w('makeBackup'));

    await type(w('password'), 'short');
    await press(w('lockAndShare'));
    expect(await screen.findByText(w('passwordShort'))).toBeOnTheScreen();

    await type(w('password'), '12345678');
    expect(screen.queryByText(w('passwordShort'))).not.toBeOnTheScreen(); // typing again clears what was wrong
    await press(w('lockAndShare'));
    expect(await screen.findByText(w('passwordEasy'))).toBeOnTheScreen();

    await type(w('password'), GOOD);
    await type(w('passwordAgain'), 'neem chai khidkI');
    await press(w('lockAndShare'));
    expect(await screen.findByText(w('passwordMismatch'))).toBeOnTheScreen();
    expect(share).not.toHaveBeenCalled();
  });

  it('can show what is typed, and says that nobody can open it without the password', async () => {
    await openSettings();
    await press(w('makeBackup'));
    expect(screen.getByText(w('passwordWarning'))).toBeOnTheScreen();
    expect(screen.getByLabelText(w('password')).props.secureTextEntry).toBe(true);

    await press(w('showPassword'));

    expect(screen.getByLabelText(w('password')).props.secureTextEntry).toBe(false);
    expect(screen.getByLabelText(w('passwordAgain')).props.secureTextEntry).toBe(false);
    await press(w('hidePassword'));
    expect(screen.getByLabelText(w('password')).props.secureTextEntry).toBe(true);
  });

  it('shares one locked .sukoon file that does not show the family inside, and asks whether it was kept', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Mohanlal' }));
    await openSettings();

    const text = await makeBackup(GOOD);

    expect(share.mock.calls[0][0]).toMatch(/\/Sukoon-backup-\d{4}-\d{2}-\d{2}\.sukoon$/);
    expect(text).toContain('"format":"sukoon-backup"');
    expect(text).not.toContain('Mohanlal');
    // Android answers the same whether the file was saved or the person backed out, so nothing is claimed.
    expect(screen.getByText(w('savedBody'))).toBeOnTheScreen();
    expect(screen.queryByText(w('keptToast'))).not.toBeOnTheScreen();

    await press(w('savedYes'));
    expect(await screen.findByText(w('keptToast'))).toBeOnTheScreen();
  });

  it('hands over the same file again for someone who backed out, without the password', async () => {
    await openSettings();
    await makeBackup(GOOD);

    await press(w('shareAgain'));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(2));
    expect(share.mock.calls[1][0]).toBe(share.mock.calls[0][0]);
  });

  it('does not let someone leave thinking there is a backup when they never said so', async () => {
    await openSettings();
    await makeBackup(GOOD);

    await press('Close');

    expect(await screen.findByText(w('notKeptToast'))).toBeOnTheScreen();
  });

  it('says so in the sheet when the phone could not share it, and tries again', async () => {
    share.mockRejectedValueOnce(new Error('no app'));
    await openSettings();
    await press(w('makeBackup'));
    await type(w('password'), GOOD);
    await type(w('passwordAgain'), GOOD);
    await press(w('lockAndShare'));

    expect(await screen.findByText(w('shareFailed'))).toBeOnTheScreen();
    expect(screen.getByText(w('notSavedTitle'))).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: w('savedYes') })).toBeNull();

    await press(w('shareAgain'));
    expect(await screen.findByText(w('savedTitle'))).toBeOnTheScreen();
  });

  it('keeps asking about a file it did hand over when a second try could not open', async () => {
    await openSettings();
    await makeBackup(GOOD);
    share.mockRejectedValueOnce(new Error('no app'));

    await press(w('shareAgain'));

    expect(await screen.findByText(w('shareFailed'))).toBeOnTheScreen();
    // The first one may well be saved, so nothing says there is no backup.
    expect(screen.getByText(w('savedTitle'))).toBeOnTheScreen();
    expect(screen.queryByText(w('notSavedTitle'))).toBeNull();
    await press(w('savedYes'));
    expect(await screen.findByText(w('keptToast'))).toBeOnTheScreen();
  });

  it('says when a prescription photo could not be read, after making it and before bringing it back', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Mohanlal' }));
    const gone = { memberId: 'papa', visitDate: '2026-10-01', doctor: '', medicines: [], notes: '', photoPath: 'file:///data/document/prescriptions/user-1/gone.jpg' };
    await addPrescription(db, gone, { newId: () => 'rx', now: () => '2026-11-01T10:00:00.000Z' });
    await openSettings();

    const text = await makeBackup(GOOD);
    expect(screen.getByText(copy.photosNotInside(1, 'English'))).toBeOnTheScreen();
    await press(w('savedYes'));

    putFile(text);
    await press(w('restoreBackup'));
    await screen.findByText(w('unlockHelp'));
    await type(w('password'), GOOD);
    await press(w('openBackupLabel'));
    expect(await screen.findByText('This backup has 1 person, 0 check-ins and 1 prescription.')).toBeOnTheScreen();
    expect(screen.getByText(copy.photosNotInside(1, 'English'))).toBeOnTheScreen();
  });

  it('takes the same Hindi password from two keyboards as the same', async () => {
    await openSettings();
    await press(w('makeBackup'));
    await type(w('password'), 'नीम चाय खि\u095cकी');
    await type(w('passwordAgain'), 'नीम चाय खि\u0921\u093cकी');
    await press(w('lockAndShare'));
    expect(await screen.findByText(w('savedTitle'))).toBeOnTheScreen();
  });

  it('says so in the sheet when the file could not be written', async () => {
    unwritable.add(`file:///cache/${copy.backupFileName(new Date())}`);
    await openSettings();
    await press(w('makeBackup'));
    await type(w('password'), GOOD);
    await type(w('passwordAgain'), GOOD);
    await press(w('lockAndShare'));

    expect(await screen.findByText(w('backupFailed'))).toBeOnTheScreen();
    expect(button(w('lockAndShare'))).toBeEnabled();
    expect(share).not.toHaveBeenCalled();
  });
});

describe('Settings: bringing a backup back', () => {
  it('brings back the family, the language, the look, the text size and the switches, all at once', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Mohanlal' }));
    await openSettings();
    // In the backup, while the app itself is in English, dark, small and without AI.
    await setSetting(db, 'language', 'Hindi');
    await setSetting(db, 'appearance', 'light');
    await setSetting(db, 'easyReading', 'on');
    await setSetting(db, 'aiChat', 'on');
    await saveMember(db, member({ id: 'sample-kid', name: 'Kabir' }));
    const text = await makeBackup(GOOD);
    await press(w('savedYes'));
    await setSetting(db, 'language', 'English');
    await setSetting(db, 'appearance', 'dark');
    await setSetting(db, 'easyReading', 'off');
    await setSetting(db, 'aiChat', 'off');

    // A new phone: someone else is there, and the backup file is picked.
    await db.run('DELETE FROM members');
    await saveMember(db, member({ id: 'other', name: 'Other' }));
    expect(screen.getByRole('switch', { name: smartChat('English') })).not.toBeChecked();
    expect(button(loadSample('English'))).toBeOnTheScreen();
    putFile(text);

    await press(w('restoreBackup'));
    await screen.findByText(w('unlockHelp'));
    await type(w('password'), 'wrong horse');
    await press(w('openBackupLabel'));
    expect(await screen.findByText(w('wrongPassword'))).toBeOnTheScreen();

    await type(w('password'), GOOD);
    await press(w('openBackupLabel'));
    // It says which backup this is, and that it brings the AI choice with it.
    expect(await screen.findByText('This backup has 2 people and 0 check-ins.')).toBeOnTheScreen();
    expect(screen.getByText(w('restoreTurnsAiOn'))).toBeOnTheScreen();
    await press(w('restoreConfirm'));
    expect((await listMembers(db)).map((m) => m.id)).toEqual(['other']);

    await type(w('restoreTypeWord'), 'restore');
    await press(w('restoreConfirm'));

    const hindi = words('Hindi');
    expect(await screen.findByText(hindi('restored'))).toBeOnTheScreen();
    expect((await listMembers(db)).map((m) => m.name).sort()).toEqual(['Kabir', 'Mohanlal']);
    const heading = screen.getByRole('header', { name: hindi('backupTitle') });
    expect(heading).toHaveStyle({
      color: tokens.color.light.text,
      fontSize: Math.round(tokens.type.h2.fontSize * tokens.type.scale.extraLarge),
    });
    await waitFor(() => expect(screen.getByRole('switch', { name: smartChat('Hindi') })).toBeChecked());
    await waitFor(() => expect(button(removeSample('Hindi'))).toBeOnTheScreen());
    expect(await getSetting(db, 'language')).toBe('Hindi');
  });

  it.each([
    ['Hindi', 'वापस'],
    ['Hinglish', 'wapas'],
    ['Hindi', 'RESTORE'],
  ] as const)('in %s takes the word "%s"', async (lang, word) => {
    const say = words(lang);
    await openSettings(lang);
    const { takeSnapshot } = jest.requireActual<typeof import('../../src/backup/snapshot')>('../../src/backup/snapshot');
    // Locked long ago with a password that would be refused today: it still opens.
    putFile(await sealBackup(JSON.stringify(await takeSnapshot(db, 'user-1')), '12345678', { random: (n) => new Uint8Array(n) }));

    await press(say('restoreBackup'));
    await screen.findByText(say('unlockHelp'));
    await type(say('password'), '12345678');
    await press(say('openBackupLabel'));
    await screen.findByRole('button', { name: say('restoreConfirm') });
    await type(say('restoreTypeWord'), 'नहीं');
    expect(button(say('restoreConfirm'))).toBeDisabled();
    await type(say('restoreTypeWord'), ` ${word} `);
    expect(button(say('restoreConfirm'))).toBeEnabled();
  });

  it('does nothing when no file is picked', async () => {
    picker.mockResolvedValue({ canceled: true, assets: null } as DocumentPicker.DocumentPickerResult);
    await openSettings();
    await press(w('restoreBackup'));
    expect(screen.queryByText(w('unlockHelp'))).toBeNull();
  });

  it('says a file is not a backup before asking for its password', async () => {
    putFile('a photo, say');
    await openSettings();
    await press(w('restoreBackup'));
    expect(await screen.findByText(w('notABackup'))).toBeOnTheScreen();
    expect(screen.queryByText(w('unlockHelp'))).toBeNull();
  });

  it('does not blame the file when the phone could not read it, and opens one picker for two presses', async () => {
    let fail: (error: Error) => void = () => undefined;
    picker.mockImplementation(() => new Promise((_resolve, reject) => (fail = reject)));
    await openSettings();
    await press(w('restoreBackup'));
    await press(w('restoreBackup'));
    expect(picker).toHaveBeenCalledTimes(1);

    fail(new Error('storage is gone'));
    expect(await screen.findByText(w('fileNotRead'))).toBeOnTheScreen();
    expect(screen.queryByText(w('notABackup'))).toBeNull();
  });

  it('says that nothing was changed when the phone could not store it', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Mohanlal' }));
    await openSettings();
    const text = await makeBackup(GOOD);
    await press(w('savedYes'));
    putFile(text);
    await press(w('restoreBackup'));
    await screen.findByText(w('unlockHelp'));
    await type(w('password'), GOOD);
    await press(w('openBackupLabel'));
    await screen.findByRole('button', { name: w('restoreConfirm') });
    await type(w('restoreTypeWord'), 'RESTORE');
    const run = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation((sql, args) => (sql.includes('INTO members') ? Promise.reject(new Error('disk full')) : run(sql, args)));

    await press(w('restoreConfirm'));

    expect(await screen.findByText(w('restoreFailed'))).toBeOnTheScreen();
    expect((await listMembers(db)).map((m) => m.name)).toEqual(['Mohanlal']);
  });
});
