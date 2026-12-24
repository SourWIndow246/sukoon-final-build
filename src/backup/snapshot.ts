// Everything a backup holds for one account, and putting it back. A snapshot is plain data: the
// rows of each table as stored, the prescription photos (as base64, by file name) and the settings
// that describe the family. It is sealed by ./envelope before it leaves the app.
//
// Restoring replaces what is on the phone for this account. Everything is checked before anything
// is written, and the rows and photos go in one transaction, so a bad file or a full disk leaves the
// phone as it was.

import { File } from 'expo-file-system';

import type { Db } from '../db/Db';
import { dayOf } from '../domain/age';
import { accountFolder, sealedPhoto, sweepPhotos } from '../prescriptions/photos';
import { BackupError } from './envelope';

/**
 * The tables a backup carries, in an order that keeps every reference pointing at a row already put
 * back, each with the schema version it arrived in. An older backup does not have a table that came
 * later: it is empty then. When a table is added to the schema, add it here with its version, or it
 * is lost on every restore.
 */
const TABLE_SINCE = {
  members: 1,
  member_parents: 1,
  member_partners: 6,
  checkins: 1,
  messages: 1,
  prescriptions: 3,
  settings: 1,
} as const;
type Table = keyof typeof TABLE_SINCE;
const TABLES = Object.keys(TABLE_SINCE) as Table[];
/** The version from which a member's age is stored with the day it was typed. */
const AGE_NOTED_SINCE = 6;
type Row = Record<string, unknown>;

/** Settings that describe the family and its choices. Never the list of PDFs, or a resting day. */
const KEPT_SETTINGS = ['selfId', 'appearance', 'language', 'plus', 'easyReading', 'weather', 'aiChat', 'readAloud', 'rxReading'];

/** A photo's file name as Sukoon makes them (a fresh id), so a name from a file can never reach outside the folder. */
const PHOTO_NAME = /^[A-Za-z0-9-]+\.jpg$/;

export type Snapshot = {
  app: 'sukoon';
  /** The schema version the rows were read at. */
  schema: number;
  tables: Record<Table, Row[]>;
  photos: Record<string, string>;
};

const fileName = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** A restored photo's place in this account's folder, or null for none or a name Sukoon would never make. */
function photoPathIn(folder: string, path: unknown): string | null {
  if (typeof path !== 'string') return null;
  const name = fileName(path);
  return PHOTO_NAME.test(name) ? `${folder}/${name}` : null;
}

async function schemaVersion(db: Db): Promise<number> {
  return (await db.first<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
}

export async function takeSnapshot(db: Db, userId: string): Promise<Snapshot> {
  const tables = {} as Record<Table, Row[]>;
  for (const table of TABLES) tables[table] = await db.all<Row>(`SELECT * FROM ${table}`);
  tables.settings = tables.settings.filter((row) => KEPT_SETTINGS.includes(String(row.key)));

  const photos: Record<string, string> = {};
  const folder = accountFolder(userId).uri;
  for (const row of tables.prescriptions) {
    const path = row.photo_path;
    if (typeof path !== 'string') continue;
    const name = fileName(path);
    if (!PHOTO_NAME.test(name)) continue;
    try {
      const sealed = await sealedPhoto(db, path);
      const file = sealed === null ? new File(path) : null; // not sealed yet
      const data = file?.exists ? await file.base64() : sealed;
      if (data) photos[name] = data;
    } catch {
      // A photo that cannot be read is left out; its prescription still comes back, without it, and
      // `photosLeftOut` counts it so the person is told.
    }
    row.photo_path = `${folder}/${name}`;
  }
  return { app: 'sukoon', schema: await schemaVersion(db), tables, photos };
}

/** How many prescriptions in a snapshot had a photo that is not in it, because it could not be read. */
export function photosLeftOut({ tables, photos }: Snapshot): number {
  return tables.prescriptions.filter(({ photo_path: path }) => typeof path === 'string' && !photos[fileName(path)]).length;
}

const isRow = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Text, a number or nothing: all that Sukoon ever stores in a column. */
const isStored = (value: unknown) => value === null || typeof value === 'string' || typeof value === 'number';

/** A couple as Sukoon writes one: two different people, the smaller id first. */
const isCouple = ({ a_id, b_id }: Row) => typeof a_id === 'string' && typeof b_id === 'string' && a_id < b_id;

/** The columns each table really has, so a column name from a file is only ever one of these. */
async function columnsOf(db: Db, table: Table): Promise<Set<string>> {
  const info = await db.all<{ name: string }>(`PRAGMA table_info(${table})`);
  return new Set(info.map((column) => column.name));
}

/** The snapshot checked against this database's schema and filled up to it, or a BackupError. */
async function checked(db: Db, value: unknown): Promise<Snapshot> {
  if (!isRow(value) || value.app !== 'sukoon' || !isRow(value.tables) || !isRow(value.photos)) {
    throw new BackupError('damaged');
  }
  const { schema } = value;
  if (typeof schema !== 'number' || !Number.isInteger(schema) || schema < 1) throw new BackupError('damaged');
  if (schema > (await schemaVersion(db))) throw new BackupError('newer');

  const tables = {} as Record<Table, Row[]>;
  for (const table of TABLES) {
    const rows: unknown = (value.tables as Record<string, unknown>)[table];
    if (schema < TABLE_SINCE[table]) {
      // That version could not have written this table, so a file that has it was made by someone else.
      if (rows !== undefined) throw new BackupError('damaged');
      tables[table] = [];
      continue;
    }
    if (!Array.isArray(rows) || !rows.every(isRow)) throw new BackupError('damaged');
    const columns = await columnsOf(db, table);
    for (const row of rows) {
      if (!Object.keys(row).every((key) => columns.has(key))) throw new BackupError('damaged');
      if (columns.has('id') && typeof row.id !== 'string') throw new BackupError('damaged');
      if (!Object.values(row).every(isStored)) throw new BackupError('damaged');
      if (table === 'member_partners' && !isCouple(row)) throw new BackupError('damaged');
    }
    tables[table] = rows;
  }
  if (schema < AGE_NOTED_SINCE) {
    // An age from an older file may have been corrected at any time, so it counts from today, as it
    // does when an older phone is updated.
    const today = dayOf(new Date());
    tables.members = tables.members.map((row) => ({ ...row, age_noted_on: today }));
  }
  for (const [name, data] of Object.entries(value.photos)) {
    if (!PHOTO_NAME.test(name) || typeof data !== 'string') throw new BackupError('damaged');
  }
  return { app: 'sukoon', schema, tables, photos: value.photos as Record<string, string> };
}

/** What a person is told about a backup before it replaces what is on the phone. */
export type BackupContents = {
  people: number;
  checkins: number;
  prescriptions: number;
  photos: number;
  /** Prescriptions whose photo could not be read when the backup was made. */
  photosLeftOut: number;
  /** It brings back a "yes" to sending things to the AI, for the chat or for prescription photos. */
  ai: boolean;
};

/** What is in an opened backup, checked the way restoring checks it. Throws the same BackupErrors, and writes nothing. */
export async function backupContents(db: Db, value: unknown): Promise<BackupContents> {
  const snapshot = await checked(db, value);
  const { members, checkins, prescriptions, settings } = snapshot.tables;
  return {
    people: members.length,
    checkins: checkins.length,
    prescriptions: prescriptions.length,
    photos: Object.keys(snapshot.photos).length,
    photosLeftOut: photosLeftOut(snapshot),
    ai: settings.some(({ key, value: saved }) => (key === 'aiChat' || key === 'rxReading') && saved === 'on'),
  };
}

/** Replace this account's data with the snapshot's. Throws a BackupError, or the write error, and then changes nothing. */
export async function restoreSnapshot(db: Db, userId: string, value: unknown): Promise<void> {
  const snapshot = await checked(db, value);

  const folder = accountFolder(userId);
  await db.tx(async () => {
    for (const table of [...TABLES].reverse()) {
      // Only the family's own settings are replaced: the phone's bookkeeping (the PDFs it must clear
      // away, a resting day) stays, and a backup cannot plant any of it.
      if (table === 'settings') {
        await db.run(`DELETE FROM settings WHERE key IN (${KEPT_SETTINGS.map(() => '?').join(', ')})`, KEPT_SETTINGS);
      } else {
        await db.run(`DELETE FROM ${table}`);
      }
    }
    for (const table of TABLES) {
      for (const row of snapshot.tables[table]) {
        if (table === 'settings' && !KEPT_SETTINGS.includes(String(row.key))) continue;
        const restored = table === 'prescriptions' ? { ...row, photo_path: photoPathIn(folder.uri, row.photo_path) } : row;
        const keys = Object.keys(restored);
        if (keys.length === 0) continue;
        // Column names were checked against the table itself; the values are bound.
        await db.run(
          `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
          keys.map((key) => restored[key]),
        );
      }
    }
    // Names are fresh ids, so a photo already there under its name (a restore on the same phone) is the
    // same photo and is left as it is.
    for (const [name, data] of Object.entries(snapshot.photos)) {
      await db.run('INSERT OR IGNORE INTO prescription_photos (name, data) VALUES (?, ?)', [name, data]);
    }
  });

  // Photos of the family that was replaced belong to no one now.
  await sweepPhotos(db, userId);
}
