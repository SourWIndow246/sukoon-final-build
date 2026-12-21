// Settings: the Smart chat (AI) switch. The real Settings tab under the real tab layout, with a
// real in-memory database, as in tests/settings/easyReading.test.tsx.

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { OpenDb } from '../../src/db/Db';
import { getSetting, setSetting } from '../../src/db/settings';
import { closeDb, freshDb } from '../screens/currentDb';
import { renderScreens, tabRoutes } from '../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('../../src/auth/SessionProvider', () => ({
  useSession: () => ({ userId: 'user-1', loading: false, signOut: jest.fn() }),
}));

let db: OpenDb;

async function openSettings() {
  const view = await renderScreens(tabRoutes, '/settings');
  await screen.findByRole('header', { name: 'Settings' });
  return view;
}

const smartSwitch = () => screen.getByRole('switch', { name: 'Smart chat (AI)' });

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Settings: Smart chat (AI)', () => {
  it('shows the switch, off until it is answered, with its hint', async () => {
    await openSettings();

    expect(smartSwitch()).toBeOnTheScreen();
    expect(smartSwitch()).not.toBeChecked();
    expect(
      screen.getByText(
        "Uses an AI service called Groq to understand free replies. Sends the conversation and health details, not the name. Needs internet.",
      ),
    ).toBeOnTheScreen();
    expect(await getSetting(db, 'aiChat')).toBeNull();
  });

  it('sits between Use local weather and Chat language', async () => {
    await openSettings();
    await screen.findByRole('header', { name: 'Chat language' });

    const headings = screen.getAllByRole('header').map((heading) => heading.props.children);
    expect(headings).toEqual([
      'Settings',
      'Appearance',
      'Easy reading',
      'Voice',
      'Use local weather',
      'Smart chat (AI)',
      'Chat language',
      'Backup',
      'Demo',
      'About Sukoon',
      'Your account',
    ]);
  });

  it('turning it on saves aiChat=on, and turning it off saves aiChat=off', async () => {
    await openSettings();

    await fireEvent.press(smartSwitch());
    await waitFor(() => expect(smartSwitch()).toBeChecked());
    expect(await getSetting(db, 'aiChat')).toBe('on');

    await fireEvent.press(smartSwitch());
    await waitFor(() => expect(smartSwitch()).not.toBeChecked());
    expect(await getSetting(db, 'aiChat')).toBe('off');
  });

  it('shows what was saved earlier', async () => {
    await setSetting(db, 'aiChat', 'on');

    await openSettings();

    await waitFor(() => expect(smartSwitch()).toBeChecked());
  });

  it('a failed save leaves it as it was and shows SAVE_FAILED', async () => {
    await openSettings();
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(smartSwitch());

    expect(await screen.findByText('Could not save your choice. Please try again.')).toBeOnTheScreen();
    expect(smartSwitch()).not.toBeChecked();
  });

  it('has a "Read prescriptions with AI" switch, off until answered, saved as rxReading', async () => {
    await renderScreens(tabRoutes, '/settings');
    const rx = await screen.findByRole('switch', { name: 'Read prescriptions with AI' });
    expect(rx).not.toBeChecked();

    await fireEvent.press(rx);

    await waitFor(() => expect(screen.getByRole('switch', { name: 'Read prescriptions with AI' })).toBeChecked());
    expect(await getSetting(db, 'rxReading')).toBe('on');
  });
});
