// Settings: the "Use local weather" switch. The real Settings tab, a real in-memory database, and
// a mocked expo-location so each test decides what the phone's permission answer is.

import * as Location from 'expo-location';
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

const weatherSwitch = () => screen.getByRole('switch', { name: 'Use local weather' });

beforeEach(async () => {
  // Only the location mocks: a blanket reset would also empty React Native's own mocked components.
  Object.values(mocked).forEach((fn) => typeof fn === 'function' && jest.mocked(fn).mockReset());
  db = await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Settings: Use local weather', () => {
  it('shows "Use local weather", off by default', async () => {
    await openSettings();

    expect(weatherSwitch()).toBeOnTheScreen();
    expect(weatherSwitch()).not.toBeChecked();
    expect(
      screen.getByText("Sukoon checks your area's weather when a chat starts. Only an approximate location is used."),
    ).toBeOnTheScreen();
  });

  it('sits after Easy reading and Voice', async () => {
    await openSettings();

    const headings = screen.getAllByRole('header').map((heading) => heading.props.children);
    expect(headings.slice(0, 5)).toEqual(['Settings', 'Appearance', 'Easy reading', 'Voice', 'Use local weather']);
  });

  it('shows the saved choice', async () => {
    await setSetting(db, 'weather', 'on');

    await openSettings();

    await waitFor(() => expect(weatherSwitch()).toBeChecked());
  });

  it('turning it on asks for location and saves weather=on when allowed', async () => {
    mocked.requestForegroundPermissionsAsync.mockResolvedValue(granted);
    await openSettings();

    await fireEvent.press(weatherSwitch());

    await waitFor(() => expect(weatherSwitch()).toBeChecked());
    expect(mocked.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(await getSetting(db, 'weather')).toBe('on');
  });

  it('when location is refused it stays off and shows LOCATION_REFUSED', async () => {
    mocked.requestForegroundPermissionsAsync.mockResolvedValue(denied);
    await openSettings();

    await fireEvent.press(weatherSwitch());

    expect(
      await screen.findByText("Location is off for Sukoon. You can allow it in your phone's settings."),
    ).toBeOnTheScreen();
    expect(weatherSwitch()).not.toBeChecked();
    expect(await getSetting(db, 'weather')).not.toBe('on');
  });

  it('turning it off saves weather=off without asking', async () => {
    mocked.requestForegroundPermissionsAsync.mockResolvedValue(granted);
    await openSettings();
    await fireEvent.press(weatherSwitch());
    await waitFor(() => expect(weatherSwitch()).toBeChecked());
    mocked.requestForegroundPermissionsAsync.mockClear();

    await fireEvent.press(weatherSwitch());

    await waitFor(() => expect(weatherSwitch()).not.toBeChecked());
    expect(mocked.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(await getSetting(db, 'weather')).toBe('off');
  });

  it('a failed save leaves it off and shows SAVE_FAILED', async () => {
    mocked.requestForegroundPermissionsAsync.mockResolvedValue(granted);
    await openSettings();
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(weatherSwitch());

    expect(await screen.findByText('Could not save your choice. Please try again.')).toBeOnTheScreen();
    expect(weatherSwitch()).not.toBeChecked();
  });
});
