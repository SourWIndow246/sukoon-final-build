// Databases as earlier releases of Sukoon made them, written out here rather than built with
// migrate(), so a change to the migrations can never quietly change what "an old phone" means.

import type { OpenDb } from '../../src/db/Db';
import { createTestDb } from './testDb';

/** What each release added, version 1 first. Never edit: these phones exist. */
const RELEASES: string[][] = [
  [
    `CREATE TABLE members (
      id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, age INTEGER NOT NULL, gender TEXT NOT NULL,
      kind TEXT NOT NULL, face INTEGER NOT NULL, relation TEXT NOT NULL, height_cm REAL, weight_kg REAL,
      blood_group TEXT, conditions TEXT NOT NULL DEFAULT '[]', allergies TEXT NOT NULL DEFAULT '[]',
      medicines TEXT NOT NULL DEFAULT '[]', vaccines TEXT NOT NULL DEFAULT '',
      family_flags TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL)`,
    'CREATE TABLE member_parents (child_id TEXT NOT NULL, parent_id TEXT NOT NULL, PRIMARY KEY (child_id, parent_id))',
    `CREATE TABLE checkins (
      id TEXT PRIMARY KEY NOT NULL, member_id TEXT NOT NULL, started_at TEXT NOT NULL, ended_at TEXT,
      complaint TEXT NOT NULL DEFAULT '', light TEXT, triage_suggestion TEXT, practice INTEGER NOT NULL DEFAULT 0)`,
    `CREATE TABLE messages (
      id TEXT PRIMARY KEY NOT NULL, checkin_id TEXT NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL,
      options TEXT NOT NULL DEFAULT '[]', at TEXT NOT NULL)`,
    'CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)',
  ],
  ['ALTER TABLE checkins ADD COLUMN weather TEXT'],
  [
    `CREATE TABLE prescriptions (
      id TEXT PRIMARY KEY NOT NULL, member_id TEXT NOT NULL, visit_date TEXT NOT NULL, doctor TEXT NOT NULL DEFAULT '',
      medicines TEXT NOT NULL DEFAULT '[]', notes TEXT NOT NULL DEFAULT '', photo_path TEXT, created_at TEXT NOT NULL)`,
  ],
  [
    'ALTER TABLE checkins ADD COLUMN doctor_verdict TEXT',
    'ALTER TABLE checkins ADD COLUMN doctor_note TEXT',
    'ALTER TABLE checkins ADD COLUMN doctor_at TEXT',
  ],
  ['CREATE TABLE prescription_photos (name TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL)'],
];

export const OLD_VERSIONS = [1, 2, 3, 4, 5];

/** An empty database as release `version` left it. */
export async function oldDb(version: number): Promise<OpenDb> {
  const db = createTestDb();
  for (const release of RELEASES.slice(0, version)) for (const statement of release) await db.run(statement);
  await db.run(`PRAGMA user_version = ${version}`);
  return db;
}

/**
 * The same family on every old phone: Dadaji, his son Papa and Papa's son Aarav, one finished check-in,
 * and (from the version that had them) a prescription with a photo and what the doctor said.
 */
export async function seedOldFamily(db: OpenDb, version: number): Promise<void> {
  await db.run(
    `INSERT INTO members (id, name, age, gender, kind, face, relation, conditions, family_flags, created_at) VALUES
     ('dadaji', 'Dadaji', 78, 'Male', 'Adult', 8, 'Dada', '["Diabetes"]', '["thyroid"]', '2025-01-01T08:00:00.000Z'),
     ('papa', 'Papa', 59, 'Male', 'Adult', 2, 'Papa', '["BP"]', '[]', '2025-01-02T08:00:00.000Z'),
     ('aarav', 'Aarav', 0, 'Male', 'Child', 0, 'Son', '[]', '[]', '2025-01-03T08:00:00.000Z')`,
  );
  await db.run("INSERT INTO member_parents (child_id, parent_id) VALUES ('papa', 'dadaji'), ('aarav', 'papa')");
  await db.run(
    `INSERT INTO checkins (id, member_id, started_at, ended_at, complaint, light, practice) VALUES
     ('c1', 'papa', '2026-09-02T09:00:00.000Z', '2026-09-02T09:10:00.000Z', 'acidity', 'green', 1)`,
  );
  await db.run(
    `INSERT INTO messages (id, checkin_id, role, text, options, at) VALUES
     ('m1', 'c1', 'assistant', 'Aaiye baat karein.', '["Haan"]', '2026-09-02T09:00:00.000Z'),
     ('m2', 'c1', 'user', 'acidity', '[]', '2026-09-02T09:01:00.000Z')`,
  );
  await db.run("INSERT INTO settings (key, value) VALUES ('language', 'English'), ('easyReading', 'on')");
  if (version >= 3) {
    await db.run(
      `INSERT INTO prescriptions (id, member_id, visit_date, doctor, medicines, notes, photo_path, created_at) VALUES
       ('rx1', 'dadaji', '2026-08-01', 'Dr. Rao', '["Dolo"]', 'Come back in a week', 'file:///data/document/prescriptions/old-user/rx-1.jpg', '2026-08-01T10:00:00.000Z')`,
    );
  }
  if (version >= 4) {
    await db.run("UPDATE checkins SET doctor_verdict = 'agreed', doctor_note = 'BP check', doctor_at = '2026-09-03T09:00:00.000Z' WHERE id = 'c1'");
  }
  if (version >= 5) await db.run("INSERT INTO prescription_photos (name, data) VALUES ('rx-1.jpg', 'UEhPVE8=')");
}
