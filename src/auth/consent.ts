// The one-time disclaimer. Agreement is kept in SecureStore, not in the database, because
// the database belongs to a signed-in account and only opens after sign-in.

import { getItemAsync, setItemAsync } from 'expo-secure-store';

/** The exact wording required wherever the disclaimer is shown. */
export const DISCLAIMER =
  'Sukoon is not a medical device and does not give diagnoses. Always consult a qualified doctor. In an emergency call 112.';

const CONSENT_KEY = 'consentAt';

/** True once the disclaimer has been agreed on this phone. */
export async function hasConsented(): Promise<boolean> {
  try {
    const agreedAt = await getItemAsync(CONSENT_KEY);
    return agreedAt !== null && !Number.isNaN(Date.parse(agreedAt));
  } catch {
    // If the store cannot be read, showing the disclaimer once more is the safe side to err on.
    return false;
  }
}

/** Remember that the disclaimer was agreed, and when (ISO time). */
export async function recordConsent(now: Date = new Date()): Promise<void> {
  await setItemAsync(CONSENT_KEY, now.toISOString());
}
