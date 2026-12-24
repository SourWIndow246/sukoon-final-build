// Settings: Demo. One tap adds the fictional sample family, the next takes it away again.

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { OpenDb } from '../../src/db/Db';
import { listMembers, saveMember } from '../../src/db/members';
import type { Lang } from '../../src/domain/types';
import { couldNotRead, loadSample, removeSample, sampleLoaded, sampleRemoved, sampleTitle } from '../../src/settings/settingsCopy';
import { member } from '../db/fixtures';
import { closeDb, freshDb } from '../screens/currentDb';
import { layoutIn, renderScreens, tabRoutes } from '../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('../../src/auth/SessionProvider', () => ({
  useSession: () => ({ userId: 'user-1', loading: false, signOut: jest.fn() }),
}));

let db: OpenDb;

async function openSettings(lang: Lang = 'English') {
  await renderScreens({ ...tabRoutes, _layout: layoutIn(lang) }, '/settings');
  await screen.findByRole('header', { name: sampleTitle(lang) });
}

/** The button, once it is known whether the family is there. */
async function press(name: string) {
  await waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled());
  await fireEvent.press(screen.getByRole('button', { name }));
}

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Settings: Demo', () => {
  it('loads the sample family, then offers to remove it, and removes it', async () => {
    await openSettings();

    await press(loadSample('English'));
    expect(await screen.findByText(sampleLoaded('English'))).toBeOnTheScreen();
    expect(await listMembers(db)).toHaveLength(11);

    await press(removeSample('English'));
    expect(await screen.findByText(sampleRemoved('English'))).toBeOnTheScreen();
    expect(await listMembers(db)).toEqual([]);
  });

  it('makes the sample family in the language the app speaks', async () => {
    await openSettings('Hindi');

    await press(loadSample('Hindi'));
    await screen.findByText(sampleLoaded('Hindi'));

    expect((await listMembers(db)).map(({ name }) => name)).toContain('राजेश');
  });

  it('offers nothing it could be wrong about when the family could not be read', async () => {
    jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await openSettings();

    expect(await screen.findByText(couldNotRead('English'))).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: loadSample('English') })).toBeNull();
  });
});
