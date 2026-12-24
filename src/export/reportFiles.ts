// The doctor-report PDFs Sukoon makes hold a person's whole health story as plain text, while the
// database they came from is encrypted. So a report is not left on the phone for longer than it is
// needed: each is remembered here when it is made, and deleted at the start of the next export, when
// the person signs out, and when Sukoon is opened over an hour later.
//
// Only files Sukoon itself made are ever touched. They are found by the addresses saved in the
// account's own database (never by looking through the print cache for .pdf files), so another
// app's file, or one the person put there, is never at risk. The list is per account, as the
// database is, and survives the app being closed.

import { File } from 'expo-file-system';

import type { Db } from '../db/Db';
import { getSetting, setSetting } from '../db/settings';

/** The saved list. Anything that is not a list of text (a damaged value) reads as an empty one. */
async function readSaved(db: Db): Promise<string[]> {
  const json = await getSetting(db, 'reportFiles');
  if (json === null) return [];
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

async function writeSaved(db: Db, uris: string[]): Promise<void> {
  await setSetting(db, 'reportFiles', JSON.stringify(uris));
}

/** Delete one file. A file that is already gone counts as deleted. False when it would not go. */
export function deleteReportFile(uri: string): boolean {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
    return true;
  } catch {
    return false;
  }
}

/**
 * Write down that a report was made at this address, after any that are already on the list.
 * Throws if it could not be saved; the caller should then delete the file, because nothing else
 * knows to.
 */
export async function rememberReport(db: Db, uri: string): Promise<void> {
  const saved = await readSaved(db);
  if (saved.includes(uri)) return;
  await writeSaved(db, [...saved, uri]);
}

/**
 * Delete every report Sukoon made earlier. Never throws: it runs before an export and before
 * sign-out, and neither may be stopped by a file that will not go. A file that would not be
 * deleted stays on the list, so the next call tries it again.
 */
export async function deleteSavedReports(db: Db): Promise<void> {
  try {
    const saved = await readSaved(db);
    if (saved.length === 0) return;
    await writeSaved(
      db,
      saved.filter((uri) => !deleteReportFile(uri)),
    );
  } catch {
    // The list could not be read or saved. The files stay where they are, and the next
    // export or sign-out tries again; the person's own action carries on.
  }
}

const HOUR_MS = 60 * 60 * 1000;

/** Whether this report was made over an hour ago, or is gone. An age that cannot be read counts as new. */
function isOld(uri: string, now: Date): boolean {
  try {
    const file = new File(uri);
    if (!file.exists) return true;
    // Either way round, so a phone whose clock was put back still clears its reports.
    return file.modificationTime !== null && Math.abs(now.getTime() - file.modificationTime) > HOUR_MS;
  } catch {
    return false;
  }
}

/**
 * Delete the reports made over an hour ago, for when the app opens. A newer one is left: Android may
 * have closed Sukoon while WhatsApp or the mail app was still reading it. Never throws.
 */
export async function deleteOldReports(db: Db, now: Date = new Date()): Promise<void> {
  try {
    const saved = await readSaved(db);
    const left = saved.filter((uri) => !isOld(uri, now) || !deleteReportFile(uri));
    if (left.length < saved.length) await writeSaved(db, left);
  } catch {
    // As above: the next opening, export or sign-out tries again.
  }
}
