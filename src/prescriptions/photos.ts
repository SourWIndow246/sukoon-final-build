// The photos kept with prescriptions. A picked image is copied into Sukoon's own folder, so it
// stays even when the picker's cache is cleared, and it is deleted again when the person removes
// it, leaves the form without saving, or removes the family member it belonged to.

import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

/** Copy the picked image into `prescriptions/` under a fresh name and return where the copy is. */
export async function savePhoto(uri: string): Promise<string> {
  const folder = new Directory(Paths.document, 'prescriptions');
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
