// The photos kept with prescriptions. They show names and medicines, so they are kept inside the
// account's encrypted database (prescription_photos), as everything else about the family is.
//
// A picked image is first copied into Sukoon's own folder for the signed-in account
// (prescriptions/<userId>/), so it stays while the form is open even when the picker's cache is
// cleared. Once the prescription is saved the photo is sealed: moved into the database, and the file
// deleted. The row's photo_path keeps the file's address, whose last part names the sealed photo.
// Files left by a form that was killed, a sealing that failed, or an older Sukoon (which kept plain
// files, some loose in prescriptions/) are dealt with when the account's database next opens.

import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import type { Db } from '../db/Db';
import { deletePrescription, updatePrescription, type PrescriptionInput } from '../db/prescriptions';
import { smallerJpeg } from './jpeg';

/** The same ids the account's database is named with (see openDb), so no id can reach outside its folder. */
const SAFE_ACCOUNT_ID = /^[A-Za-z0-9-]+$/;

/** This account's own photo folder. */
export function accountFolder(userId: string): Directory {
  if (!SAFE_ACCOUNT_ID.test(userId)) throw new Error('Cannot keep photos: invalid user id.');
  return new Directory(Paths.document, 'prescriptions', userId);
}

/** Copy the picked image into this account's `prescriptions/<userId>/` under a fresh name and return where the copy is. The picker's own copy in the cache is cleared. */
export async function savePhoto(uri: string, userId: string): Promise<string> {
  const folder = accountFolder(userId);
  folder.create({ intermediates: true, idempotent: true });
  const copy = new File(folder, `${randomUUID()}.jpg`);
  const picked = new File(uri);
  await picked.copy(copy);
  if (picked.uri.startsWith(Paths.cache.uri)) deletePhotos([picked.uri]);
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

// Big enough to read handwriting when zoomed, small enough to load a list of them.
const SEALED_LONG_SIDE = 2400;
const SEALED_QUALITY = 0.8;

/** The photo in the file, made smaller when the phone can, as it is when it cannot. */
async function photoData(path: string): Promise<string> {
  try {
    return await smallerJpeg(path, SEALED_LONG_SIDE, SEALED_QUALITY);
  } catch {
    return new File(path).base64();
  }
}

/**
 * Move the photo in the file at `path` into the encrypted database, then delete the file. Throws,
 * and keeps the file, when the photo cannot be read or stored; the next sweep tries again.
 */
export async function sealPhoto(db: Db, path: string): Promise<void> {
  const data = await photoData(path);
  if (data === '') throw new Error('The photo is empty.');
  await db.run('INSERT OR IGNORE INTO prescription_photos (name, data) VALUES (?, ?)', [fileName(path), data]);
  deletePhotos([path]);
}

/**
 * Correct a saved prescription, photo and all. A new photo is sealed before the old one is dropped. If
 * it cannot be sealed now it stays a plain file, which the next sweep seals. Throws, and changes
 * nothing that was saved, when the correction cannot be stored.
 */
export async function editPrescription(db: Db, id: string, p: PrescriptionInput): Promise<void> {
  if (p.photoPath !== null && (await sealedPhoto(db, p.photoPath)) === null) {
    await sealPhoto(db, p.photoPath).catch(() => undefined);
  }
  const dropped = await updatePrescription(db, id, p);
  if (dropped !== null) deletePhotos([dropped]);
}

/** Remove a prescription for good, with its photo wherever that is. */
export async function removePrescription(db: Db, id: string): Promise<void> {
  const dropped = await deletePrescription(db, id);
  if (dropped !== null) deletePhotos([dropped]);
}

/** The sealed photo's base64 for a prescription's photo path, or null when it is not sealed. */
export async function sealedPhoto(db: Db, path: string): Promise<string | null> {
  const row = await db.first<{ data: string }>('SELECT data FROM prescription_photos WHERE name = ?', [fileName(path)]);
  return row?.data ?? null;
}

/** What an Image can show for a prescription's photo path: the sealed photo, or the file while it is still one. */
export async function photoUri(db: Db, path: string): Promise<string> {
  const data = await sealedPhoto(db, path);
  return data === null ? path : `data:image/jpeg;base64,${data}`;
}

/**
 * Tidy this account's photos: seal every plain file a prescription still points to, delete every
 * file in the account's folder that is sealed already or belongs to no prescription, and drop sealed
 * photos no prescription points to. Only that one folder is listed, so another account's photos are
 * safe. Never throws, and deletes nothing if the folder or the database cannot be read: a photo that
 * is kept for nothing costs a little space, but one deleted by mistake costs a prescription.
 */
export async function sweepPhotos(db: Db, userId: string): Promise<void> {
  try {
    const folder = accountFolder(userId);
    // List first, then ask the database: a photo copied in between is then never in the list.
    const found = folder.exists ? folder.list().filter((item): item is File => item instanceof File) : [];
    const rows = await db.all<{ photo_path: string }>('SELECT photo_path FROM prescriptions WHERE photo_path IS NOT NULL');
    const names = await db.all<{ name: string }>('SELECT name FROM prescription_photos');
    const used = new Set(rows.map((row) => fileName(row.photo_path)));
    const sealed = new Set(names.map((row) => row.name));

    deletePhotos(found.map((file) => file.uri).filter((uri) => sealed.has(fileName(uri)) || !used.has(fileName(uri))));
    for (const { photo_path: path } of rows) {
      if (sealed.has(fileName(path))) continue;
      try {
        if (new File(path).exists) await sealPhoto(db, path);
      } catch {
        // It stays a plain file for now; the rest are still sealed.
      }
    }
    for (const { name } of names) {
      if (!used.has(name)) await db.run('DELETE FROM prescription_photos WHERE name = ?', [name]);
    }
  } catch {
    // Nothing more to do; the next time the database opens will try again.
  }
}

// Where the camera and the resizer put their own copies. They clear up after themselves unless Android
// closes Sukoon first, which it does on phones with little memory while the camera is open.
const PICKER_FOLDERS = ['ImagePicker', 'ImageManipulator'];
const HOUR_MS = 60 * 60 * 1000;

/**
 * Delete the photos left in those two cache folders for longer than `olderThanMs`. The hour keeps it
 * off a photo being taken right now; pass 0 at sign-out, when nothing of the account should stay. Never
 * throws, and needs no database.
 */
export function sweepPickerCache(now: Date = new Date(), olderThanMs: number = HOUR_MS): void {
  for (const name of PICKER_FOLDERS) {
    try {
      const folder = new Directory(Paths.cache, name);
      if (!folder.exists) continue;
      const left = folder.list().filter((item): item is File => item instanceof File);
      // A file whose age is not known only goes when everything does.
      const old = left.filter((file) => olderThanMs === 0 || (file.modificationTime !== null && Math.abs(now.getTime() - file.modificationTime) > olderThanMs));
      deletePhotos(old.map((file) => file.uri));
    } catch {
      // The folder cannot be read; the next opening tries again.
    }
  }
}
