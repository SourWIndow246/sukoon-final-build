// Settings: the Voice section and its line about voice typing.

import { screen } from '@testing-library/react-native';

import { VOICE_TYPING_NOTE } from '../../src/voice/voiceCopy';
import { closeDb, freshDb } from '../screens/currentDb';
import { renderScreens, tabRoutes } from '../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('../../src/auth/SessionProvider', () => ({
  useSession: () => ({ userId: 'user-1', loading: false, signOut: jest.fn() }),
}));


async function openSettings() {
  await renderScreens(tabRoutes, '/settings');
  await screen.findByRole('header', { name: 'Settings' });
}

beforeEach(async () => {
  await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Settings: Voice', () => {
  it('has no read-aloud switch: that is the speaker at the top of the chat', async () => {
    await openSettings();
    await screen.findByText(VOICE_TYPING_NOTE);
    expect(screen.queryByRole('switch', { name: 'Read questions aloud' })).not.toBeOnTheScreen();
  });

  it('says that voice typing goes through Google', async () => {
    await openSettings();
    expect(await screen.findByText(VOICE_TYPING_NOTE)).toBeOnTheScreen();
    expect(VOICE_TYPING_NOTE).toBe(
      "Voice typing uses Google's speech service, so what you say is sent to Google to be turned into text.",
    );
  });
});
