// The two things the red result offers: ring 112, and look for the nearest emergency department.
// Both hand over to the phone's own dialler and Maps, and report whether that worked, so the screen
// can say what to do by hand instead of failing silently.

import { Linking } from 'react-native';

const CALL_URL = 'tel:112';
const NEAREST_URL = 'geo:0,0?q=emergency+hospital+near+me';

/** Opens `url` in whichever app handles it. False when no app does, or the phone refuses. */
async function open(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/** Opens the dialler with 112 ready to call. It does not place the call itself. */
export function callEmergency(): Promise<boolean> {
  return open(CALL_URL);
}

/** Opens Maps on a search for an emergency hospital near the person. */
export function nearestEmergency(): Promise<boolean> {
  return open(NEAREST_URL);
}
