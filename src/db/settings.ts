// Small per-account choices, saved as text.

import type { Db } from './Db';

/**
 * `appearance`: dark / light / system. `language`: English / Hindi / Hinglish.
 * `plus`: the old demo plan switch, no longer read (everything is free). `reportFiles`: a JSON list of the doctor-report PDFs Sukoon has
 * made and not yet deleted, so they can be found and removed (src/export/reportFiles.ts).
 * `easyReading`, `weather` and `aiChat`: switches, saved as `'on'` or `'off'`. `aiChat` is the
 * smart (AI) chat; it stays unset until the person has answered the question about it.
 * `selfId`: the id of the member who is the person using the app ("you" in the tree).
 * `treeSeen`: the shape of the family when the tree last grew in, so it grows again only after a change.
 */
export type SettingKey = 'selfId' | 'treeSeen' | 'appearance' | 'language' | 'plus' | 'reportFiles' | 'easyReading' | 'weather' | 'aiChat' | 'aiRestDay' | 'readAloud' | 'rxReading' | 'rxDraft' | 'voiceNoticeShown';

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
