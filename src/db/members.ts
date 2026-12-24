// Family members, stored on the phone. A member always comes back with real arrays for
// conditions, allergies, medicines, familyFlags, parentIds and partnerIds, and with their age
// worked out for today (`now`): what is stored is the age as typed and the day it was typed.

import type { Db } from './Db';
import { ADULT_AGE, ageIsKnown, currentAge, dayOf } from '../domain/age';
import { createsCycle, PARENTS_MAX, STEP_PARENTS_MAX } from '../domain/family';
import type { Gender, Member, MemberKind, ParentKind } from '../domain/types';

type MemberRow = {
  id: string;
  name: string;
  /** As typed on age_noted_on, not as it is today. */
  age: number;
  age_months: number | null;
  age_noted_on: string | null;
  born_on: string | null;
  passed_away: number;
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

type ParentRow = { child_id: string; parent_id: string; kind: string };
type PartnerRow = { a_id: string; b_id: string };

/** Read a JSON list of strings. Anything else (even damaged text) reads as an empty list. */
export function toList(json: string): string[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

/** The age facts of a row, and how old that makes them on `today`. */
const ageOf = (row: MemberRow, today: string) =>
  currentAge(
    {
      age: row.age,
      ...(row.age_months !== null && { ageMonths: row.age_months }),
      ageNotedOn: row.age_noted_on,
      bornOn: row.born_on,
      passedAway: row.passed_away === 1,
    },
    today,
  );

function toMember(row: MemberRow, parents: ParentRow[], partnerIds: string[], today: string): Member {
  const age = ageOf(row, today);
  // A child who has turned 18 since their age was typed. One marked as a child at 18 or over stays so.
  const grewUp = row.kind === 'Child' && row.age < ADULT_AGE && age.age >= ADULT_AGE;
  return {
    id: row.id,
    name: row.name,
    ...age,
    bornOn: row.born_on,
    ageNotedOn: row.age_noted_on,
    passedAway: row.passed_away === 1,
    gender: row.gender,
    kind: grewUp ? 'Adult' : row.kind,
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
    parentIds: parents.map((link) => link.parent_id),
    parentKinds: Object.fromEntries(parents.map((link) => [link.parent_id, kindOf(link)])),
    partnerIds,
    createdAt: row.created_at,
  };
}

const kindOf = (link: ParentRow): ParentKind => (link.kind === 'step' ? 'step' : 'birth');

/** Everyone, those who have died included (see livingMembers in domain/family), oldest profile first. */
export async function listMembers(db: Db, now: Date = new Date()): Promise<Member[]> {
  const rows = await db.all<MemberRow>('SELECT * FROM members ORDER BY created_at, rowid');
  const links = await db.all<ParentRow>('SELECT child_id, parent_id, kind FROM member_parents ORDER BY rowid');
  const couples = await db.all<PartnerRow>('SELECT a_id, b_id FROM member_partners ORDER BY rowid');

  const parentsOf = new Map<string, ParentRow[]>();
  for (const link of links) parentsOf.set(link.child_id, [...(parentsOf.get(link.child_id) ?? []), link]);
  const partnersOf = new Map<string, string[]>();
  for (const { a_id, b_id } of couples) {
    partnersOf.set(a_id, [...(partnersOf.get(a_id) ?? []), b_id]);
    partnersOf.set(b_id, [...(partnersOf.get(b_id) ?? []), a_id]);
  }
  const today = dayOf(now);
  return rows.map((row) => toMember(row, parentsOf.get(row.id) ?? [], partnersOf.get(row.id) ?? [], today));
}

async function partnersIn(db: Db, id: string): Promise<string[]> {
  const couples = await db.all<PartnerRow>('SELECT a_id, b_id FROM member_partners WHERE a_id = ? OR b_id = ? ORDER BY rowid', [id, id]);
  return couples.map((couple) => (couple.a_id === id ? couple.b_id : couple.a_id));
}

export async function getMember(db: Db, id: string, now: Date = new Date()): Promise<Member | null> {
  const row = await db.first<MemberRow>('SELECT * FROM members WHERE id = ?', [id]);
  if (!row) return null;
  const links = await db.all<ParentRow>(
    'SELECT child_id, parent_id, kind FROM member_parents WHERE child_id = ? ORDER BY rowid',
    [id],
  );
  return toMember(row, links, await partnersIn(db, id), dayOf(now));
}

/**
 * The age to store, with the day it counts from. A member in hand carries the age they are today, so
 * storing that beside the old day would count the years since twice: while the age has not been
 * changed, what was stored stays as it is. One exception: someone who has turned 18 since and is
 * marked as a child after all is stored at the age they are now, or they would be read as grown up again.
 */
function agePair(m: Member, saved: MemberRow | null, today: string): { age: number; ageMonths: number | null; notedOn: string | null } {
  const given = { age: m.age, ageMonths: m.ageMonths ?? null };
  // Nobody knows how old they were: no day is noted for an age that only stands in for it.
  if (!ageIsKnown(m)) return { ...given, notedOn: null };
  if (saved === null || saved.age_noted_on !== m.ageNotedOn) return { ...given, notedOn: m.ageNotedOn ?? today };
  if (m.kind === 'Child' && saved.age < ADULT_AGE && m.age >= ADULT_AGE) return { ...given, notedOn: today };
  const shown = ageOf(saved, today);
  const same =
    saved.age_noted_on !== null &&
    shown.age === m.age &&
    shown.ageMonths === m.ageMonths &&
    saved.born_on === m.bornOn &&
    (saved.passed_away === 1) === m.passedAway;
  return same ? { age: saved.age, ageMonths: saved.age_months, notedOn: saved.age_noted_on as string } : { ...given, notedOn: today };
}

/** One couple's row: always the smaller id first. */
const coupleKey = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

/** What saveMember does, inside a transaction somebody else has open. */
async function writeMember(db: Db, m: Member, now: Date): Promise<void> {
  const saved = await db.first<MemberRow>('SELECT * FROM members WHERE id = ?', [m.id]);
  const { age, ageMonths, notedOn } = agePair(m, saved, dayOf(now));
  await db.run(
    `INSERT INTO members (
       id, name, age, gender, kind, face, relation, height_cm, weight_kg, blood_group,
       conditions, allergies, medicines, vaccines, family_flags, created_at,
       age_months, age_noted_on, born_on, passed_away
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, age = excluded.age, gender = excluded.gender,
       kind = excluded.kind, face = excluded.face, relation = excluded.relation,
       height_cm = excluded.height_cm, weight_kg = excluded.weight_kg,
       blood_group = excluded.blood_group, conditions = excluded.conditions,
       allergies = excluded.allergies, medicines = excluded.medicines,
       vaccines = excluded.vaccines, family_flags = excluded.family_flags,
       created_at = excluded.created_at, age_months = excluded.age_months,
       age_noted_on = excluded.age_noted_on, born_on = excluded.born_on,
       passed_away = excluded.passed_away`,
    [
      m.id,
      m.name,
      age,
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
      ageMonths,
      notedOn,
      m.bornOn,
      m.passedAway ? 1 : 0,
    ],
  );
  await db.run('DELETE FROM member_parents WHERE child_id = ?', [m.id]);
  for (const parentId of new Set(m.parentIds)) {
    await db.run('INSERT INTO member_parents (child_id, parent_id, kind) VALUES (?, ?, ?)', [m.id, parentId, m.parentKinds[parentId] ?? 'birth']);
  }
  // Only what changed is written, so the order the partners were linked in stays.
  const wanted = new Set(m.partnerIds.filter((id) => id !== m.id));
  const linked = await partnersIn(db, m.id);
  for (const id of linked) if (!wanted.has(id)) await db.run('DELETE FROM member_partners WHERE a_id = ? AND b_id = ?', coupleKey(m.id, id));
  for (const id of wanted) if (!linked.includes(id)) await db.run('INSERT INTO member_partners (a_id, b_id) VALUES (?, ?)', coupleKey(m.id, id));
}

/**
 * Add the member, or update them if they are already saved. Their own parent and partner links become
 * the ones given; nobody else's links to other people are touched.
 */
export async function saveMember(db: Db, m: Member, now: Date = new Date()): Promise<void> {
  await db.tx(() => writeMember(db, m, now));
}

async function mustExist(db: Db, ids: string[]): Promise<void> {
  for (const id of ids) {
    if ((await db.first('SELECT id FROM members WHERE id = ?', [id])) === null) throw new Error('That person is not in the family any more.');
  }
}

/**
 * Link two people as husband and wife, or partners. It shows on both; linking them again changes
 * nothing. Throws for someone and their own parent or anyone further up, step parents too.
 */
export async function linkPartners(db: Db, a: string, b: string): Promise<void> {
  if (a === b) throw new Error('A person cannot be their own partner.');
  await db.tx(async () => {
    await mustExist(db, [a, b]);
    const members = await listMembers(db);
    if (createsCycle(a, b, members) || createsCycle(b, a, members)) throw new Error('A parent and their child cannot be partners.');
    await db.run('INSERT OR IGNORE INTO member_partners (a_id, b_id) VALUES (?, ?)', coupleKey(a, b));
  });
}

/** Take the link between two partners away, from both. Their children stay linked to each of them. */
export async function unlinkPartners(db: Db, a: string, b: string): Promise<void> {
  await db.run('DELETE FROM member_partners WHERE a_id = ? AND b_id = ?', coupleKey(a, b));
}

/** What linkParent does, inside a transaction somebody else has open. */
async function writeParentLink(db: Db, childId: string, parentId: string, kind: ParentKind): Promise<void> {
  await mustExist(db, [childId, parentId]);
  const members = await listMembers(db);
  if (createsCycle(childId, parentId, members)) throw new Error('Someone cannot be their own ancestor.');
  const child = members.find((m) => m.id === childId) as Member;
  if (child.partnerIds.includes(parentId)) throw new Error('A partner cannot also be a parent.');
  const sameKind = child.parentIds.filter((id) => id !== parentId && child.parentKinds[id] === kind);
  if (sameKind.length >= (kind === 'birth' ? PARENTS_MAX : STEP_PARENTS_MAX)) {
    throw new Error(kind === 'birth' ? 'This person already has two parents by birth.' : 'This person already has two step parents.');
  }
  await db.run(
    `INSERT INTO member_parents (child_id, parent_id, kind) VALUES (?, ?, ?)
     ON CONFLICT(child_id, parent_id) DO UPDATE SET kind = excluded.kind`,
    [childId, parentId, kind],
  );
}

/**
 * Link one parent to a child, or change what kind of parent they are, leaving the child's other
 * parents as they are. Throws, and changes nothing, for a loop (someone their own ancestor), their
 * husband or wife, a third parent by birth, a third step parent, or a person who is not in the family.
 */
export async function linkParent(db: Db, childId: string, parentId: string, kind: ParentKind = 'birth'): Promise<void> {
  await db.tx(() => writeParentLink(db, childId, parentId, kind));
}

/**
 * Save a person and make them a parent of `childId`, as one step: when the link cannot be made (see
 * linkParent) the person is not saved either, so nobody is left in the family without their place in it.
 */
export async function saveParentOf(db: Db, childId: string, parent: Member, kind: ParentKind, now: Date = new Date()): Promise<void> {
  await db.tx(async () => {
    await writeMember(db, parent, now);
    await writeParentLink(db, childId, parent.id, kind);
  });
}

/** Take the link between a child and one parent away. Both people stay. */
export async function removeParentLink(db: Db, childId: string, parentId: string): Promise<void> {
  await db.run('DELETE FROM member_parents WHERE child_id = ? AND parent_id = ?', [childId, parentId]);
}

/**
 * Remove a member, their check-ins and the messages in them, their prescriptions, and every
 * parent and partner link they are part of, as one step. Their children stay; they just lose the link
 * to this parent. If they were "you" (the setting `selfId`), nobody is until someone is chosen. Resolves to the photo paths their prescriptions had: any plain file still there is the caller's to delete once the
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
    await db.run('DELETE FROM member_partners WHERE a_id = ? OR b_id = ?', [id, id]);
    await db.run("DELETE FROM settings WHERE key = 'selfId' AND value = ?", [id]);
    await db.run('DELETE FROM members WHERE id = ?', [id]);
  });
  return photoPaths;
}
