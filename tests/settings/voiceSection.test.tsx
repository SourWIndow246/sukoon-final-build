// Settings: the Voice section, with the "Read questions aloud" switch and the line about voice typing.

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { OpenDb } from '../../src/db/Db';
import { getSetting } from '../../src/db/settings';
import { VOICE_TYPING_NOTE } from '../../src/voice/voiceCopy';
import { closeDb, freshDb } from '../screens/currentDb';
import { renderScreens, tabRoutes } from '../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('../../src/auth/SessionProvider', () => ({
  useSession: () => ({ userId: 'user-1', loading: false, signOut: jest.fn() }),
}));

let db: OpenDb;

async function openSettings() {
  await renderScreens(tabRoutes, '/settings');
  await screen.findByRole('header', { name: 'Settings' });
}

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Settings: Voice', () => {
  it('has a "Read questions aloud" switch, off at first, that is saved when turned on', async () => {
    await openSettings();
    const toggle = await screen.findByRole('switch', { name: 'Read questions aloud' });
    expect(toggle).not.toBeChecked();

    await fireEvent.press(toggle);

    await waitFor(() => expect(screen.getByRole('switch', { name: 'Read questions aloud' })).toBeChecked());
    expect(await getSetting(db, 'readAloud')).toBe('on');
  });

  it('says that voice typing goes through Google', async () => {
    await openSettings();
    await screen.findByRole('switch', { name: 'Read questions aloud' });
    expect(screen.getByText(VOICE_TYPING_NOTE)).toBeOnTheScreen();
    expect(VOICE_TYPING_NOTE).toBe(
      "Voice typing uses Google's speech service, so what you say is sent to Google to be turned into text.",
    );
  });
});
