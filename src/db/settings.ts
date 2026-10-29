// Small per-account choices, saved as text.

import type { Db } from './Db';

/**
 * `appearance`: dark / light / system. `language`: English / Hindi / Hinglish.
 * `plus`: the demo plan switch.
 */
export type SettingKey = 'appearance' | 'language' | 'plus';

export async function getSetting(db: Db, key: SettingKey): Promise<string | null> {
  const row = await db.first<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row ? row.value : null;
}

export async function setSetting(db: Db, key: SettingKey, value: string): Promise<void> {
  await db.run(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value],
  );
}
