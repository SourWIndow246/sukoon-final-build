// Family members, stored on the phone. A member always comes back with real arrays for
// conditions, allergies, medicines, familyFlags and parentIds.

import type { Db } from './Db';
import type { Gender, Member, MemberKind } from '../domain/types';

type MemberRow = {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  kind: MemberKind;
  face: number;
  relation: string;
  height_cm: number | null;
  weight_kg: number | null;
  blood_group: string | null;
  conditions: string;
  allergies: string;
  medicines: string;
  vaccines: string;
  family_flags: string;
  created_at: string;
};

type ParentRow = { child_id: string; parent_id: string };

/** Read a JSON list of strings. Anything else (even damaged text) reads as an empty list. */
export function toList(json: string): string[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function toMember(row: MemberRow, parentIds: string[]): Member {
  return {
    id: row.id,
    name: row.name,
    age: row.age,
    gender: row.gender,
    kind: row.kind,
    face: row.face,
    relation: row.relation,
    // Optional fields are left out, not set to undefined, when they were never filled in.
    ...(row.height_cm !== null && { heightCm: row.height_cm }),
    ...(row.weight_kg !== null && { weightKg: row.weight_kg }),
    ...(row.blood_group !== null && { bloodGroup: row.blood_group }),
    conditions: toList(row.conditions),
    allergies: toList(row.allergies),
    medicines: toList(row.medicines),
    vaccines: row.vaccines,
    familyFlags: toList(row.family_flags),
    parentIds,
    createdAt: row.created_at,
  };
}

/** Everyone, oldest profile first. */
export async function listMembers(db: Db): Promise<Member[]> {
  const rows = await db.all<MemberRow>('SELECT * FROM members ORDER BY created_at, rowid');
  const links = await db.all<ParentRow>('SELECT child_id, parent_id FROM member_parents ORDER BY rowid');

  const parentsOf = new Map<string, string[]>();
  for (const { child_id, parent_id } of links) {
    parentsOf.set(child_id, [...(parentsOf.get(child_id) ?? []), parent_id]);
  }
  return rows.map((row) => toMember(row, parentsOf.get(row.id) ?? []));
}

export async function getMember(db: Db, id: string): Promise<Member | null> {
  const row = await db.first<MemberRow>('SELECT * FROM members WHERE id = ?', [id]);
  if (!row) return null;
  const links = await db.all<ParentRow>(
    'SELECT child_id, parent_id FROM member_parents WHERE child_id = ? ORDER BY rowid',
    [id],
  );
  return toMember(
    row,
    links.map((link) => link.parent_id),
  );
}

/** Add the member, or update them if they are already saved. Their parent links are replaced. */
export async function saveMember(db: Db, m: Member): Promise<void> {
  await db.tx(async () => {
    await db.run(
      `INSERT INTO members (
         id, name, age, gender, kind, face, relation, height_cm, weight_kg, blood_group,
         conditions, allergies, medicines, vaccines, family_flags, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, age = excluded.age, gender = excluded.gender,
         kind = excluded.kind, face = excluded.face, relation = excluded.relation,
         height_cm = excluded.height_cm, weight_kg = excluded.weight_kg,
         blood_group = excluded.blood_group, conditions = excluded.conditions,
         allergies = excluded.allergies, medicines = excluded.medicines,
         vaccines = excluded.vaccines, family_flags = excluded.family_flags,
         created_at = excluded.created_at`,
      [
        m.id,
        m.name,
        m.age,
        m.gender,
        m.kind,
        m.face,
        m.relation,
        m.heightCm ?? null,
        m.weightKg ?? null,
        m.bloodGroup ?? null,
        JSON.stringify(m.conditions),
        JSON.stringify(m.allergies),
        JSON.stringify(m.medicines),
        m.vaccines,
        JSON.stringify(m.familyFlags),
        m.createdAt,
      ],
    );
    await db.run('DELETE FROM member_parents WHERE child_id = ?', [m.id]);
    for (const parentId of new Set(m.parentIds)) {
      await db.run('INSERT INTO member_parents (child_id, parent_id) VALUES (?, ?)', [m.id, parentId]);
    }
  });
}

/**
 * Remove a member, their check-ins and the messages in them, their prescriptions, and every
 * parent link they are part of, as one step. Their children stay; they just lose the link to this
 * parent. Resolves to the photo paths their prescriptions had: any plain file still there is the caller's to delete once the
 * removal has gone through (nothing is returned if it did not).
 */
export async function removeMember(db: Db, id: string): Promise<string[]> {
  let photoPaths: string[] = [];
  await db.tx(async () => {
    const photos = await db.all<{ photo_path: string }>(
      'SELECT photo_path FROM prescriptions WHERE member_id = ? AND photo_path IS NOT NULL',
      [id],
    );
    photoPaths = photos.map((row) => row.photo_path);
    for (const path of photoPaths) {
      await db.run('DELETE FROM prescription_photos WHERE name = ?', [path.slice(path.lastIndexOf('/') + 1)]);
    }
    await db.run('DELETE FROM prescriptions WHERE member_id = ?', [id]);
    await db.run(
      'DELETE FROM messages WHERE checkin_id IN (SELECT id FROM checkins WHERE member_id = ?)',
      [id],
    );
    await db.run('DELETE FROM checkins WHERE member_id = ?', [id]);
    await db.run('DELETE FROM member_parents WHERE child_id = ? OR parent_id = ?', [id, id]);
    await db.run('DELETE FROM members WHERE id = ?', [id]);
  });
  return photoPaths;
}
