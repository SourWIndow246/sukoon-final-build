// Small touches felt in the hand, always beside something seen, never instead of it and never while
// scrolling. They use Android's own touch feedback, so someone who has switched that off on their
// phone feels nothing, and a phone that cannot do one is simply quiet.

import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';

/** Newer kinds of touch are missing on older phones, so each has a stand-in every phone knows. */
async function feel(kind: AndroidHaptics, orElse: AndroidHaptics): Promise<void> {
  try {
    await performAndroidHapticsAsync(kind);
  } catch {
    try {
      await performAndroidHapticsAsync(orElse);
    } catch {
      // No touch feedback on this phone: what is on the screen already says it.
    }
  }
}

/** A tab, a chip or an answer was chosen. */
export const tick = (): void => void feel(AndroidHaptics.Segment_Tick, AndroidHaptics.Clock_Tick);

/** A sheet or the tree came to rest where the finger sent it. */
export const snap = (): void => void feel(AndroidHaptics.Gesture_End, AndroidHaptics.Context_Click);

/** Something was saved. */
export const success = (): void => void feel(AndroidHaptics.Confirm, AndroidHaptics.Context_Click);

/** Something could not be done. */
export const failure = (): void => void feel(AndroidHaptics.Reject, AndroidHaptics.Long_Press);

/** A red result arrived. The strongest one, and only for that. */
export const warning = (): void => void feel(AndroidHaptics.Long_Press, AndroidHaptics.Virtual_Key);
