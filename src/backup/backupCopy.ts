// The words of backing up and restoring.

export const BACKUP = 'Backup';
export const BACKUP_HINT = "Everything stays on this phone. A backup is one locked file you can keep in Drive or send to yourself, to bring your family's records back on a new phone.";
export const MAKE_BACKUP = 'Back up this phone';
export const RESTORE_BACKUP = 'Restore a backup';

export const PASSWORD = 'Backup password';
export const PASSWORD_AGAIN = 'Type the password again';
export const PASSWORD_WARNING = 'If you forget this password, the backup cannot be opened. Sukoon cannot recover it.';
export const PASSWORD_SHORT = 'Use at least 8 characters.';
export const PASSWORD_MISMATCH = 'The two passwords are not the same.';
export const LOCK_AND_SHARE = 'Lock and share';
export const LOCKING = 'Locking your backup…';
export const BACKUP_MADE = 'Backup made. Keep the file somewhere safe.';
export const BACKUP_FAILED = "Couldn't make the backup. Please try again.";

export const OPEN_BACKUP = 'Open backup';
export const OPENING = 'Opening your backup…';
export const WRONG_PASSWORD = "That password doesn't open this backup.";
export const NOT_A_BACKUP = "This file isn't a Sukoon backup, or it is damaged.";
export const NEWER_BACKUP = 'This backup is from a newer Sukoon. Update the app first.';
export const RESTORE_WORD = 'RESTORE';
export const RESTORE_QUESTION = `This replaces everything on this phone for this account with the backup. Type ${RESTORE_WORD} to go ahead.`;
export const RESTORE_CONFIRM = 'Replace with the backup';
export const RESTORED = 'Backup restored.';
export const RESTORE_FAILED = "Couldn't restore the backup. Nothing was changed.";
export const CANCEL = 'Cancel';

export const MIN_PASSWORD = 8;

/** Sukoon-backup-2026-11-04.sukoon */
export function backupFileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `Sukoon-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.sukoon`;
}
