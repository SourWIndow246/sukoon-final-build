// Once an account is deleted on the server, everything of it on this phone goes too. The database's
// key goes first: without it the encrypted file can never be read again, even if deleting the file
// itself fails. Then the file and the copies SQLite keeps beside it, the account's prescription
// photos, and the cache, where backups and doctor reports wait to be shared. Nothing of any other
// account on the phone is touched, and this never throws: it does what it can.

import { Directory, File, Paths } from 'expo-file-system';
import { deleteItemAsync } from 'expo-secure-store';
import { defaultDatabaseDirectory } from 'expo-sqlite';

import { accountFolder } from '../prescriptions/photos';

/** What a Supabase user id (a UUID) is made of; anything else is not looked for at all. */
const USER_ID = /^[A-Za-z0-9-]+$/;

function quietly(step: () => void): void {
  try {
    step();
  } catch {
    // Best effort: the key is already gone, so whatever is left cannot be read.
  }
}

/** Delete everything of the account `userId` on this phone. */
export async function forgetAccountOnPhone(userId: string): Promise<void> {
  if (!USER_ID.test(userId)) return;

  try {
    await deleteItemAsync(`db-key-${userId}`);
  } catch {
    // Carry on: the files below still go.
  }

  // sukoon-<id>.db, its -wal, -shm and -journal, and any copy set aside as unreadable.
  const prefix = `sukoon-${userId}.db`;
  quietly(() => {
    for (const entry of new Directory(defaultDatabaseDirectory).list()) {
      if (entry instanceof File && entry.name.startsWith(prefix)) quietly(() => entry.delete());
    }
  });

  quietly(() => {
    const photos = accountFolder(userId);
    if (photos.exists) photos.delete();
  });

  // The cache holds only files waiting to be shared or read once; none of them is needed again.
  quietly(() => {
    for (const entry of Paths.cache.list()) quietly(() => entry.delete());
  });
}
