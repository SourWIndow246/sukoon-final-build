// The photos kept with prescriptions. A picked image is copied into Sukoon's own folder for the
// signed-in account (prescriptions/<userId>/), so it stays even when the picker's cache is cleared
// and so it is plain on disk whose it is. It is deleted again when the person removes it, leaves
// the form without saving, or removes the family member it belonged to, and anything left over
// is swept up when the account's database next opens.
//
// Photos saved before there was an account folder live loose in prescriptions/. They are not moved:
// the rows that point at them keep working, and the sweep only ever looks inside an account folder.

import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import type { Db } from '../db/Db';

/** The same ids the account's database is named with (see openDb), so no id can reach outside its folder. */
const SAFE_ACCOUNT_ID = /^[A-Za-z0-9-]+$/;

/** This account's own photo folder. */
export function accountFolder(userId: string): Directory {
  if (!SAFE_ACCOUNT_ID.test(userId)) throw new Error('Cannot keep photos: invalid user id.');
  return new Directory(Paths.document, 'prescriptions', userId);
}

/** Copy the picked image into this account's `prescriptions/<userId>/` under a fresh name and return where the copy is. */
export async function savePhoto(uri: string, userId: string): Promise<string> {
  const folder = accountFolder(userId);
  folder.create({ intermediates: true, idempotent: true });
  const copy = new File(folder, `${randomUUID()}.jpg`);
  await new File(uri).copy(copy);
  return copy.uri;
}

/**
 * Delete these photos. Never throws: it runs after a removal that has already gone through, and a
 * photo that is already gone, or will not go, must not turn that into an error. The rest are still tried.
 */
export function deletePhotos(paths: string[]): void {
  for (const path of paths) {
    try {
      const file = new File(path);
      if (file.exists) file.delete();
    } catch {
      // Nothing more to do for this one; carry on with the others.
    }
  }
}

/** The last part of a path, which is all that tells one of our photos from another (each name is a fresh id). */
const fileName = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/**
 * Delete every file in this account's photo folder that no prescription points to: a copy made by
 * a form that was killed, or one a failed removal left behind. Only that one folder is looked at,
 * so another account's photos and the old shared folder are safe. Never throws, and does nothing
 * at all if the folder or the database cannot be read: a photo that is kept for nothing costs a
 * little space, but one deleted by mistake costs a prescription.
 */
export async function sweepPhotos(db: Db, userId: string): Promise<void> {
  try {
    const folder = accountFolder(userId);
    // List first, then ask the database: a photo copied in between is then never in the list.
    const found = folder.list().filter((item): item is File => item instanceof File);
    if (found.length === 0) return;
    const rows = await db.all<{ photo_path: string }>('SELECT photo_path FROM prescriptions WHERE photo_path IS NOT NULL');
    const used = new Set(rows.map((row) => fileName(row.photo_path)));
    deletePhotos(found.filter((file) => !used.has(fileName(file.uri))).map((file) => file.uri));
  } catch {
    // Nothing more to do; the next time the database opens will try again.
  }
}
