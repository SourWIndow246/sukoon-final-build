// Settings: Demo. One tap adds the fictional sample family, the next takes it away again.

import { fireEvent, screen } from '@testing-library/react-native';

import type { OpenDb } from '../../src/db/Db';
import { listMembers, saveMember } from '../../src/db/members';
import type { Lang } from '../../src/domain/types';
import { LOAD_SAMPLE, REMOVE_SAMPLE, SAMPLE_LOADED, SAMPLE_REMOVED } from '../../src/settings/DemoSection';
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
  await screen.findByRole('header', { name: 'Settings' });
}

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  await closeDb();
});

describe('Settings: Demo', () => {
  it('loads the sample family, then offers to remove it, and removes it', async () => {
    await openSettings();

    await fireEvent.press(await screen.findByRole('button', { name: LOAD_SAMPLE }));
    expect(await screen.findByText(SAMPLE_LOADED)).toBeOnTheScreen();
    expect(await listMembers(db)).toHaveLength(11);

    await fireEvent.press(await screen.findByRole('button', { name: REMOVE_SAMPLE }));
    expect(await screen.findByText(SAMPLE_REMOVED)).toBeOnTheScreen();
    expect(await listMembers(db)).toEqual([]);
  });

  it('makes the sample family in the language the app speaks', async () => {
    await openSettings('Hindi');

    await fireEvent.press(await screen.findByRole('button', { name: LOAD_SAMPLE }));
    await screen.findByText(SAMPLE_LOADED);

    expect((await listMembers(db)).map(({ name }) => name)).toContain('राजेश');
  });
});
