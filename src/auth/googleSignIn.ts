// Google sign-in on the phone: Android's own account picker (Credential Manager) hands back a
// Google ID token, which SessionProvider gives to Supabase. The picker lives in a small Kotlin
// module, modules/sukoon-google-sign-in. Without that module (tests, an older build) or without a
// Google client id in .env, Google sign-in is simply not offered and email sign-in still works.

import { requireOptionalNativeModule } from 'expo';
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';

/** The error code the native module uses when the phone has no Google account to pick. */
export const NO_GOOGLE_ACCOUNT = 'ERR_NO_GOOGLE_ACCOUNT';

export type NativeGoogleSignIn = {
  /**
   * Open Google's account picker. `clientId` is the Web OAuth client id (the one Supabase checks
   * tokens against); `hashedNonce` is the SHA-256 hex of the nonce. Resolves with the ID token,
   * or null when the person closes the picker. Rejects with code NO_GOOGLE_ACCOUNT when the phone
   * has no Google account, and with another error for anything else.
   */
  signIn(clientId: string, hashedNonce: string): Promise<string | null>;
  /** Forget the account chosen last time, so the picker asks again after signing out. */
  clearCredentialState(): Promise<void>;
};

/** The Web OAuth client id from .env, or null when this build has none. Read on each call so tests can set it. */
function webClientId(): string | null {
  const id = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  return id ? id : null;
}

/** The native module, or null where the app was built without it (tests, iOS, an older build). */
export function nativeGoogleSignIn(): NativeGoogleSignIn | null {
  return Platform.OS === 'android' ? requireOptionalNativeModule<NativeGoogleSignIn>('SukoonGoogleSignIn') : null;
}

/** True when this build can offer "Continue with Google". */
export function isGoogleSignInAvailable(): boolean {
  return webClientId() !== null && nativeGoogleSignIn() !== null;
}

/**
 * Ask the person to pick a Google account. Resolves with the ID token and the raw nonce for
 * Supabase's signInWithIdToken, or null when they closed the picker. Errors pass through with
 * their `code`, so the caller can tell "no Google account" from other failures.
 */
export async function requestGoogleCredential(): Promise<{ token: string; nonce: string } | null> {
  const native = nativeGoogleSignIn();
  const clientId = webClientId();
  if (!native || !clientId) throw new Error('Google sign-in is not available on this build.');

  // Google signs the hash of the nonce into the token; Supabase hashes the raw nonce and compares,
  // so a token can't be replayed from another sign-in.
  const nonce = randomUUID();
  const hashedNonce = await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce);
  const token = await native.signIn(clientId, hashedNonce);
  return token === null ? null : { token, nonce };
}

/** Forget the last chosen account on this phone. Never throws. */
export async function clearGoogleCredentialState(): Promise<void> {
  try {
    await nativeGoogleSignIn()?.clearCredentialState();
  } catch {
    // Nothing to do: the next sign-in simply shows the picker as usual.
  }
}
