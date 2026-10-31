// Prescriptions from past doctor visits, stored on the phone. Sukoon only keeps what the person
// typed and the photo they took; it never reads the photo or says anything about the medicines.

import { randomUUID } from 'expo-crypto';

import type { CheckinDeps } from './checkins';
import type { Db } from './Db';
import { toList } from './members';

export type Prescription = {
  id: string;
  memberId: string;
  /** The day of the visit, as YYYY-MM-DD. */
  visitDate: string;
  doctor: string;
  /** The medicines written on it, as the person typed them. */
  medicines: string[];
  notes: string;
  /** Where the copy of the photo is kept on the phone; null when there is no photo. */
  photoPath: string | null;
  /** ISO 8601 timestamp of when it was saved. */
  createdAt: string;
};

type PrescriptionRow = {
  id: string;
  member_id: string;
  visit_date: string;
  doctor: string;
  medicines: string;
  notes: string;
  photo_path: string | null;
  created_at: string;
};

const defaultDeps: CheckinDeps = {
  newId: randomUUID,
  now: () => new Date().toISOString(),
};

function toPrescription(row: PrescriptionRow): Prescription {
  return {
    id: row.id,
    memberId: row.member_id,
    visitDate: row.visit_date,
    doctor: row.doctor,
    medicines: toList(row.medicines),
    notes: row.notes,
    photoPath: row.photo_path,
    createdAt: row.created_at,
  };
}

/** Save a prescription and return its id. */
export async function addPrescription(
  db: Db,
  p: Omit<Prescription, 'id' | 'createdAt'>,
  deps: CheckinDeps = defaultDeps,
): Promise<string> {
  const id = deps.newId();
  await db.run(
    `INSERT INTO prescriptions (id, member_id, visit_date, doctor, medicines, notes, photo_path, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, p.memberId, p.visitDate, p.doctor, JSON.stringify(p.medicines), p.notes, p.photoPath, deps.now()],
  );
  return id;
}

/** One member's prescriptions, newest visit first. Two on the same day: the one saved last first. */
export async function listPrescriptions(db: Db, memberId: string): Promise<Prescription[]> {
  const rows = await db.all<PrescriptionRow>(
    'SELECT * FROM prescriptions WHERE member_id = ? ORDER BY visit_date DESC, created_at DESC, rowid DESC',
    [memberId],
  );
  return rows.map(toPrescription);
}

/** The prescription from this member's most recent visit, or null when there is none. */
export async function latestPrescription(db: Db, memberId: string): Promise<Prescription | null> {
  const row = await db.first<PrescriptionRow>(
    'SELECT * FROM prescriptions WHERE member_id = ? ORDER BY visit_date DESC, created_at DESC, rowid DESC LIMIT 1',
    [memberId],
  );
  return row === null ? null : toPrescription(row);
}
