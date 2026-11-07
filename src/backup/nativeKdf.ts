// The backup's password step (PBKDF2-SHA256) in the phone's own code: modules/sukoon-kdf, a small
// Kotlin module over Android's built-in HMAC-SHA256. In JavaScript on Hermes the same 210,000
// rounds took about two minutes; natively they take a moment. Bytes cross as base64, so the
// password's UTF-8 bytes are exactly the ones the JavaScript version uses.

import { requireOptionalNativeModule } from 'expo';

export type NativeKdf = {
  /** PBKDF2-HMAC-SHA256 of the base64 `password` bytes and `salt`; the key as base64. */
  pbkdf2Sha256(password: string, salt: string, iterations: number, length: number): Promise<string>;
};

/** The native module, or null where the app was built without it (tests, an older build). */
export function nativeKdf(): NativeKdf | null {
  return requireOptionalNativeModule<NativeKdf>('SukoonKdf');
}
