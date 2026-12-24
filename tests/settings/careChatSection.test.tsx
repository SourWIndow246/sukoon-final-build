// Settings: what care chats may use. The real Settings tab under the real tab layout, with a real
// in-memory database, and a mocked expo-location so each test decides what the phone answers.

import * as Location from 'expo-location';
import { Linking } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { OpenDb } from '../../src/db/Db';
import { getSetting, setSetting, type SettingKey } from '../../src/db/settings';
import { rxSetting, rxSettingHint } from '../../src/prescriptions/rxCopy';
import {
  couldNotRead,
  easyReading,
  locationRefused,
  onOff,
  smartChat,
  smartChatHint,
  weather,
  weatherHint,
} from '../../src/settings/settingsCopy';
import { lookNotSaved } from '../../src/theme/themeCopy';
import { voiceTypingNote } from '../../src/voice/voiceCopy';
import { closeDb, freshDb } from '../screens/currentDb';
import { layoutIn, renderScreens, tabRoutes } from '../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('../../src/auth/SessionProvider', () => ({
  useSession: () => ({ userId: 'user-1', loading: false, signOut: jest.fn() }),
}));
jest.mock('expo-location', () => ({
  Accuracy: { Lowest: 1 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

const mocked = jest.mocked(Location);
const granted = { status: 'granted', granted: true } as Location.LocationPermissionResponse;
const denied = { status: 'denied', granted: false } as Location.LocationPermissionResponse;

let db: OpenDb;

async function openSettings() {
  await renderScreens(tabRoutes, '/settings');
  await screen.findByRole('header', { name: 'Settings' });
}

const theSwitch = (name: string) => screen.getByRole('switch', { name });
const ready = (name: string) => waitFor(() => expect(theSwitch(name)).toBeEnabled());

beforeEach(async () => {
  // Only the location mocks: a blanket reset would also empty React Native's own mocked components.
  Object.values(mocked).forEach((fn) => typeof fn === 'function' && jest.mocked(fn).mockReset());
  mocked.requestForegroundPermissionsAsync.mockResolvedValue(granted);
  db = await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe.each<[string, SettingKey, string, string]>([
  ['the smart chat', 'aiChat', smartChat('English'), smartChatHint('English')],
  ['reading a prescription', 'rxReading', rxSetting('English'), rxSettingHint('English')],
  ['the weather', 'weather', weather('English'), weatherHint('English')],
])('Settings: %s', (_what, key, name, hint) => {
  it('is off until it is answered, and says what it does', async () => {
    await openSettings();
    await ready(name);

    expect(theSwitch(name)).not.toBeChecked();
    expect(screen.getByText(hint)).toBeOnTheScreen();
    expect(await getSetting(db, key)).toBeNull();
  });

  it('is saved when it is turned on, and when it is turned off', async () => {
    await openSettings();
    await ready(name);

    await fireEvent.press(theSwitch(name));
    await waitFor(() => expect(theSwitch(name)).toBeChecked());
    expect(await getSetting(db, key)).toBe('on');

    await fireEvent.press(theSwitch(name));
    await waitFor(() => expect(theSwitch(name)).not.toBeChecked());
    expect(await getSetting(db, key)).toBe('off');
  });

  it('shows what was saved earlier', async () => {
    await setSetting(db, key, 'on');
    await openSettings();
    await waitFor(() => expect(theSwitch(name)).toBeChecked());
  });

  it('stays as it was, and says so, when it could not be saved', async () => {
    await openSettings();
    await ready(name);
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(theSwitch(name));

    expect(await screen.findByText(lookNotSaved('English'))).toBeOnTheScreen();
    expect(theSwitch(name)).not.toBeChecked();
  });
});

describe('Settings: before the choices are known', () => {
  const NAMES = [smartChat('English'), rxSetting('English'), weather('English')];

  it('shows neither on nor off, and takes no press, while they are being read', async () => {
    await setSetting(db, 'aiChat', 'on');
    const first = db.first.bind(db);
    let let_go: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (let_go = resolve));
    jest.spyOn(db, 'first').mockImplementation(async (sql, args) => {
      if (args?.[0] === 'aiChat') await held;
      return first(sql, args) as never;
    });
    await openSettings();

    for (const name of NAMES) {
      expect(theSwitch(name)).toBeDisabled();
      expect(theSwitch(name)).not.toHaveTextContent(/Off/);
      expect(theSwitch(name)).not.toHaveTextContent(/On$/);
    }
    await fireEvent.press(theSwitch(NAMES[0]));

    await act(async () => let_go());
    await waitFor(() => expect(theSwitch(NAMES[0])).toBeChecked());
    expect(theSwitch(NAMES[0])).toHaveTextContent(`${NAMES[0]}${onOff(true, 'English')}`);
    expect(theSwitch(NAMES[1])).toHaveTextContent(`${NAMES[1]}${onOff(false, 'English')}`);
    expect(await getSetting(db, 'aiChat')).toBe('on');
  });

  // An "Off" that is really on would be a wrong statement about where health details go.
  it('never says off when they cannot be read: it says so, and tries again', async () => {
    await setSetting(db, 'aiChat', 'on');
    const first = db.first.bind(db);
    const spy = jest
      .spyOn(db, 'first')
      .mockImplementation((sql, args) => (args?.[0] === 'aiChat' ? Promise.reject(new Error('locked')) : (first(sql, args) as never)));
    await openSettings();

    expect(await screen.findByText(couldNotRead('English'))).toBeOnTheScreen();
    for (const name of NAMES) expect(screen.queryByRole('switch', { name })).toBeNull();

    spy.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(theSwitch(NAMES[0])).toBeChecked());
  });
});

describe('Settings: the weather needs the phone to agree', () => {
  const name = weather('English');

  it('asks for the location when it is turned on, and not when it is turned off', async () => {
    await openSettings();
    await ready(name);
    await fireEvent.press(theSwitch(name));
    await waitFor(() => expect(theSwitch(name)).toBeChecked());
    expect(mocked.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);

    await fireEvent.press(theSwitch(name));
    await waitFor(() => expect(theSwitch(name)).not.toBeChecked());
    expect(mocked.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it('stays off when that is refused, and says how to allow it for as long as it matters', async () => {
    mocked.requestForegroundPermissionsAsync.mockResolvedValue(denied);
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await openSettings();
    await ready(name);
    await fireEvent.press(theSwitch(name));

    expect(await screen.findByText(locationRefused('English'))).toBeOnTheScreen();
    expect(theSwitch(name)).not.toBeChecked();
    expect(await getSetting(db, 'weather')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Open phone settings' }));
    expect(settings).toHaveBeenCalled();

    mocked.requestForegroundPermissionsAsync.mockResolvedValue(granted);
    await fireEvent.press(theSwitch(name));
    await waitFor(() => expect(theSwitch(name)).toBeChecked());
    expect(screen.queryByText(locationRefused('English'))).toBeNull();
  });
});

it('says that voice typing goes through Google, and has no read-aloud switch: that is in the chat', async () => {
  await openSettings();
  expect(screen.getByText(voiceTypingNote('English'))).toBeOnTheScreen();
  expect(screen.getAllByRole('switch')).toHaveLength(4);
});

it('says all of it in Hindi, on and off too', async () => {
  await setSetting(db, 'language', 'Hindi');
  await setSetting(db, 'aiChat', 'on');
  await renderScreens({ ...tabRoutes, _layout: layoutIn('Hindi') }, '/settings');
  await waitFor(() => expect(theSwitch(smartChat('Hindi'))).toBeChecked());

  expect(theSwitch(smartChat('Hindi'))).toHaveTextContent(/चालू$/);
  expect(theSwitch(easyReading('Hindi'))).toHaveTextContent(/बंद$/);
  expect(screen.getByText(smartChatHint('Hindi'))).toBeOnTheScreen();
});
