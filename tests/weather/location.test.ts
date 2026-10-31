// Location: the approximate position, only ever read when permission was already given.

import * as Location from 'expo-location';

import { approximatePosition, askForLocation } from '../../src/weather/location';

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
const fix = (latitude: number, longitude: number) =>
  ({ coords: { latitude, longitude } }) as Location.LocationObject;

beforeEach(() => {
  jest.resetAllMocks();
});

describe('approximatePosition', () => {
  it('is null, without asking or reading, when permission is not granted', async () => {
    mocked.getForegroundPermissionsAsync.mockResolvedValue(denied);

    await expect(approximatePosition()).resolves.toBeNull();
    expect(mocked.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(mocked.getLastKnownPositionAsync).not.toHaveBeenCalled();
    expect(mocked.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('uses the last known position when there is one', async () => {
    mocked.getForegroundPermissionsAsync.mockResolvedValue(granted);
    mocked.getLastKnownPositionAsync.mockResolvedValue(fix(28.6, 77.2));

    await expect(approximatePosition()).resolves.toEqual({ lat: 28.6, lon: 77.2 });
    expect(mocked.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('only trusts a last known position from the past hour', async () => {
    mocked.getForegroundPermissionsAsync.mockResolvedValue(granted);
    mocked.getLastKnownPositionAsync.mockResolvedValue(fix(28.6, 77.2));

    await approximatePosition();

    expect(mocked.getLastKnownPositionAsync).toHaveBeenCalledWith({ maxAge: 60 * 60 * 1000 });
  });

  it('asks for a low-accuracy position when there is no last known one', async () => {
    mocked.getForegroundPermissionsAsync.mockResolvedValue(granted);
    mocked.getLastKnownPositionAsync.mockResolvedValue(null);
    mocked.getCurrentPositionAsync.mockResolvedValue(fix(19.07, 72.87));

    await expect(approximatePosition()).resolves.toEqual({ lat: 19.07, lon: 72.87 });
    expect(mocked.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: Location.Accuracy.Lowest });
  });

  it('is null when reading the position fails', async () => {
    mocked.getForegroundPermissionsAsync.mockResolvedValue(granted);
    mocked.getLastKnownPositionAsync.mockResolvedValue(null);
    mocked.getCurrentPositionAsync.mockRejectedValue(new Error('location services off'));

    await expect(approximatePosition()).resolves.toBeNull();
  });

  it('is null when the permission check itself fails', async () => {
    mocked.getForegroundPermissionsAsync.mockRejectedValue(new Error('no module'));

    await expect(approximatePosition()).resolves.toBeNull();
  });
});

describe('askForLocation', () => {
  it('is true when allowed', async () => {
    mocked.requestForegroundPermissionsAsync.mockResolvedValue(granted);

    await expect(askForLocation()).resolves.toBe(true);
  });

  it('is false when refused', async () => {
    mocked.requestForegroundPermissionsAsync.mockResolvedValue(denied);

    await expect(askForLocation()).resolves.toBe(false);
  });

  it('is false when asking fails', async () => {
    mocked.requestForegroundPermissionsAsync.mockRejectedValue(new Error('boom'));

    await expect(askForLocation()).resolves.toBe(false);
  });
});
