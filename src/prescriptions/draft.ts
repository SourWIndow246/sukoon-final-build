// A half-filled prescription, kept in the account's encrypted database while the camera or the gallery
// is in front. Android may close Sukoon to make room for the camera, and the photo and everything typed
// would be gone. It is written just before the camera opens and dropped as soon as the form is back.

import * as ImagePicker from 'expo-image-picker';

import type { Db } from '../db/Db';
import { getSetting, setSetting } from '../db/settings';
import { savePhoto, sealedPhoto } from './photos';

export type RxDraft = {
  /** When it was kept, as an ISO time. */
  at: string;
  /** The saved prescription that was being corrected, or null for a new one. */
  editId: string | null;
  memberId: string | null;
  doctor: string;
  dateText: string;
  medicines: string[];
  medicineDraft: string;
  notes: string;
  photoPath: string | null;
};

/** Without a photo waiting, a draft this old is not worth interrupting anybody with. */
const FRESH_MS = 60 * 60 * 1000;

export const keepDraft = (db: Db, draft: RxDraft) => setSetting(db, 'rxDraft', JSON.stringify(draft));

export const dropDraft = (db: Db) => db.run("DELETE FROM settings WHERE key = 'rxDraft'");

export async function readDraft(db: Db): Promise<RxDraft | null> {
  const text = await getSetting(db, 'rxDraft');
  if (text === null) return null;
  try {
    const draft = JSON.parse(text) as RxDraft | null;
    return draft !== null && Array.isArray(draft.medicines) && typeof draft.dateText === 'string' ? draft : null;
  } catch {
    return null;
  }
}

/** The photo that was taken while Sukoon was closed, if there is one waiting. */
async function waitingPhoto(): Promise<string | null> {
  const result = await ImagePicker.getPendingResultAsync();
  if (result === null || !('canceled' in result) || result.canceled) return null;
  return result.assets[0]?.uri ?? null;
}

/**
 * Whether there is a half-filled prescription to go back to. Run it only after the photo sweep, which
 * deletes every file no prescription points to: the waiting photo is copied into the folder here. Never throws.
 */
export async function recoverDraft(db: Db, accountId: string, now: Date = new Date()): Promise<RxDraft | null> {
  try {
    const draft = await readDraft(db);
    if (draft === null) return null;
    const waiting = await waitingPhoto().catch(() => null);
    if (waiting === null && Math.abs(now.getTime() - Date.parse(draft.at)) > FRESH_MS) {
      await dropDraft(db);
      return null;
    }
    const taken = waiting === null ? null : await savePhoto(waiting, accountId).catch(() => null);
    // A photo that was on the form but never saved has just been swept away; one of a saved prescription has not.
    const kept = draft.photoPath !== null && (await sealedPhoto(db, draft.photoPath)) !== null ? draft.photoPath : null;
    const back = { ...draft, photoPath: taken ?? kept };
    await keepDraft(db, back);
    return back;
  } catch {
    return null;
  }
}
