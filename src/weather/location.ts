// The phone's approximate position, for the weather. The only place Sukoon touches location.

import * as Location from 'expo-location';

/**
 * Where the phone roughly is. This never asks: if the person has not allowed location (or took the
 * permission away after turning the weather on), it is `null`. Low accuracy is all the weather needs.
 */
export async function approximatePosition(): Promise<{ lat: number; lon: number } | null> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return null;
    const fix =
      (await Location.getLastKnownPositionAsync()) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }));
    if (!fix) return null;
    return { lat: fix.coords.latitude, lon: fix.coords.longitude };
  } catch {
    return null;
  }
}

/** Ask the person to allow location while the app is open. True only if they said yes. */
export async function askForLocation(): Promise<boolean> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    return permission.granted;
  } catch {
    return false;
  }
}
