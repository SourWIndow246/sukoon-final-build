// Database schema, versioned with SQLite's `user_version`. To change the schema later,
// add a new entry at the end of MIGRATIONS and never edit an entry that has shipped.

import type { Db } from './Db';

/** MIGRATIONS[n] takes a database from version n to n + 1. One statement per string. */
const MIGRATIONS: string[][] = [
  [
    // Lists (conditions, allergies, medicines, family flags) are JSON arrays of strings.
    // A member's parents live in member_parents, not here.
    `CREATE TABLE members (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      kind TEXT NOT NULL,
      face INTEGER NOT NULL,
      relation TEXT NOT NULL,
      height_cm REAL,
      weight_kg REAL,
      blood_group TEXT,
      conditions TEXT NOT NULL DEFAULT '[]',
      allergies TEXT NOT NULL DEFAULT '[]',
      medicines TEXT NOT NULL DEFAULT '[]',
      vaccines TEXT NOT NULL DEFAULT '',
      family_flags TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    )`,
    // Rows are read back in insertion order, which is the order the parents were given.
    `CREATE TABLE member_parents (
      child_id TEXT NOT NULL,
      parent_id TEXT NOT NULL,
      PRIMARY KEY (child_id, parent_id)
    )`,
    // ended_at, light and triage_suggestion stay NULL until the check-in is finished.
    `CREATE TABLE checkins (
      id TEXT PRIMARY KEY NOT NULL,
      member_id TEXT NOT NULL,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      complaint TEXT NOT NULL DEFAULT '',
      light TEXT,
      triage_suggestion TEXT,
      practice INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE messages (
      id TEXT PRIMARY KEY NOT NULL,
      checkin_id TEXT NOT NULL,
      role TEXT NOT NULL,
      text TEXT NOT NULL,
      options TEXT NOT NULL DEFAULT '[]',
      at TEXT NOT NULL
    )`,
    `CREATE TABLE settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    )`,
  ],
  // Version 2: the weather a check-in was made in, as JSON text. NULL when there was none.
  ['ALTER TABLE checkins ADD COLUMN weather TEXT'],
  // Version 3: prescriptions from past doctor visits. visit_date is YYYY-MM-DD, medicines a JSON
  // array of strings, and photo_path the address of a copy of the photo kept on the phone (NULL
  // when there is none).
  [
    `CREATE TABLE prescriptions (
      id TEXT PRIMARY KEY NOT NULL,
      member_id TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      doctor TEXT NOT NULL DEFAULT '',
      medicines TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT '',
      photo_path TEXT,
      created_at TEXT NOT NULL
    )`,
  ],
  // Version 4: what the doctor said about a check-in's result, given by the person afterwards.
  // doctor_verdict is agreed, more, less or none; all three are NULL until it is given.
  [
    'ALTER TABLE checkins ADD COLUMN doctor_verdict TEXT',
    'ALTER TABLE checkins ADD COLUMN doctor_note TEXT',
    'ALTER TABLE checkins ADD COLUMN doctor_at TEXT',
  ],
  // Version 5: the prescription photos themselves, as base64 JPEG, so they are encrypted with the
  // rest. `name` is the last part of a prescription's photo_path, which stays as it was.
  [
    `CREATE TABLE prescription_photos (
      name TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL
    )`,
  ],
  // Version 6: the family tree. born_on is YYYY-MM-DD, YYYY-MM or YYYY. age and age_months are as they
  // were typed on age_noted_on (YYYY-MM-DD) and are counted on from there (see domain/age). An age
  // saved before now may have been corrected at any time, so it counts from the day of this update.
  [
    'ALTER TABLE members ADD COLUMN passed_away INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE members ADD COLUMN born_on TEXT',
    'ALTER TABLE members ADD COLUMN age_months INTEGER',
    'ALTER TABLE members ADD COLUMN age_noted_on TEXT',
    "UPDATE members SET age_noted_on = date('now', 'localtime')",
    // birth or step. Everyone linked before now was asked for as a parent by birth.
    "ALTER TABLE member_parents ADD COLUMN kind TEXT NOT NULL DEFAULT 'birth'",
    // One row per couple, with the smaller id first, so a couple can never be stored twice.
    `CREATE TABLE member_partners (
      a_id TEXT NOT NULL,
      b_id TEXT NOT NULL,
      PRIMARY KEY (a_id, b_id),
      CHECK (a_id < b_id)
    )`,
    'CREATE INDEX member_partners_b ON member_partners (b_id)',
    'CREATE INDEX checkins_started ON checkins (started_at)',
    'CREATE INDEX checkins_member ON checkins (member_id, started_at)',
    'CREATE INDEX messages_checkin ON messages (checkin_id)',
    'CREATE INDEX prescriptions_member ON prescriptions (member_id, visit_date)',
  ],
];

/** The schema version this app writes. */
export const SCHEMA_VERSION = MIGRATIONS.length;

/**
 * Bring the database up to the latest schema. Safe to run on every launch: it does only
 * the steps the database has not had yet, and each step succeeds or is undone as a whole.
 */
export async function migrate(db: Db): Promise<void> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  if (current > MIGRATIONS.length) {
    throw new Error(
      `The saved data is from a newer version of Sukoon ` +
        `(schema ${current}, this app knows ${MIGRATIONS.length}).`,
    );
  }

  for (let version = current; version < MIGRATIONS.length; version++) {
    await db.tx(async () => {
      for (const statement of MIGRATIONS[version]) await db.run(statement);
      // `version` is our own loop counter, so it is safe to put in the statement.
      await db.run(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
