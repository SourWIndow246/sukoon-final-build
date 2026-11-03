// Check-ins (one conversation about one person's complaint) and the messages in them.
// A check-in is open until finishCheckin gives it a result. A result is guidance only,
// stored as `triage_suggestion` JSON.

import { randomUUID } from 'expo-crypto';

import type { Db } from './Db';
import type { Light, TriageSuggestion } from '../domain/types';
import type { Weather } from '../weather/weather';

/** What the doctor made of a result: in line with it, more or less serious, or no doctor seen. */
export type DoctorVerdict = 'agreed' | 'more' | 'less' | 'none';

export type DoctorFeedback = {
  verdict: DoctorVerdict;
  /** In the person's own words; may be empty. Never sent to the AI. */
  note: string;
  /** ISO 8601 timestamp of when it was given. */
  at: string;
};

const VERDICTS: readonly string[] = ['agreed', 'more', 'less', 'none'];
/** The longest note kept. */
export const DOCTOR_NOTE_MAX = 300;

export type Checkin = {
  id: string;
  memberId: string;
  /** ISO 8601 timestamps. */
  startedAt: string;
  /** Null while the check-in is still open. */
  endedAt: string | null;
  /** What the person said was wrong; empty until it is set. */
  complaint: string;
  /** Null while the check-in is still open. */
  light: Light | null;
  /** Null while the check-in is still open. */
  triageSuggestion: TriageSuggestion | null;
  /** True for the practice conversation, which is not a medical assessment. */
  practice: boolean;
  /** The weather when the check-in began; null when it was off, unavailable, or the row is older. */
  weather: Weather | null;
  /** What the doctor said about the result, once the person has said; null until then. */
  doctorFeedback: DoctorFeedback | null;
};

export type MessageRole = 'user' | 'assistant';

export type CheckinMessage = {
  id: string;
  checkinId: string;
  role: MessageRole;
  text: string;
  /** Quick-reply choices shown with this message; empty when there were none. */
  options: string[];
  at: string;
};

/** Where new ids and times come from. Tests swap this for fixed values. */
export type CheckinDeps = {
  newId: () => string;
  /** The current time as an ISO 8601 string. */
  now: () => string;
};

const defaultDeps: CheckinDeps = {
  newId: randomUUID,
  now: () => new Date().toISOString(),
};

type CheckinRow = {
  id: string;
  member_id: string;
  started_at: string;
  ended_at: string | null;
  complaint: string;
  light: Light | null;
  triage_suggestion: string | null;
  practice: number;
  weather: string | null;
  doctor_verdict: string | null;
  doctor_note: string | null;
  doctor_at: string | null;
};

type MessageRow = {
  id: string;
  checkin_id: string;
  role: MessageRole;
  text: string;
  options: string;
  at: string;
};

/** The stored weather, or null when there is none or what is stored is not a weather reading. */
function readWeather(text: string | null): Weather | null {
  if (text === null) return null;
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null) return null;
    const { tempC, feelsLikeC, humidity, at } = value as Record<string, unknown>;
    if (typeof tempC !== 'number' || typeof feelsLikeC !== 'number' || typeof humidity !== 'number') return null;
    if (typeof at !== 'string') return null;
    return { tempC, feelsLikeC, humidity, at };
  } catch {
    return null;
  }
}

function toCheckin(row: CheckinRow): Checkin {
  return {
    id: row.id,
    memberId: row.member_id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    complaint: row.complaint,
    light: row.light,
    triageSuggestion:
      row.triage_suggestion === null ? null : (JSON.parse(row.triage_suggestion) as TriageSuggestion),
    practice: row.practice === 1,
    weather: readWeather(row.weather),
    doctorFeedback:
      row.doctor_verdict !== null && VERDICTS.includes(row.doctor_verdict) && row.doctor_at !== null
        ? { verdict: row.doctor_verdict as DoctorVerdict, note: row.doctor_note ?? '', at: row.doctor_at }
        : null,
  };
}

function toMessage(row: MessageRow): CheckinMessage {
  const options: unknown = JSON.parse(row.options);
  return {
    id: row.id,
    checkinId: row.checkin_id,
    role: row.role,
    text: row.text,
    options: Array.isArray(options) ? options.filter((o): o is string => typeof o === 'string') : [],
    at: row.at,
  };
}

/** Open a new check-in for a member, with the weather it begins in if there is any, and return its id. */
export async function startCheckin(
  db: Db,
  memberId: string,
  practice: boolean,
  deps: CheckinDeps = defaultDeps,
  weather: Weather | null = null,
): Promise<string> {
  const id = deps.newId();
  await db.run('INSERT INTO checkins (id, member_id, started_at, practice, weather) VALUES (?, ?, ?, ?, ?)', [
    id,
    memberId,
    deps.now(),
    practice ? 1 : 0,
    weather === null ? null : JSON.stringify(weather),
  ]);
  return id;
}

export async function addMessage(
  db: Db,
  checkinId: string,
  msg: { role: MessageRole; text: string; options?: string[] },
  deps: CheckinDeps = defaultDeps,
): Promise<void> {
  await db.run(
    'INSERT INTO messages (id, checkin_id, role, text, options, at) VALUES (?, ?, ?, ?, ?, ?)',
    [deps.newId(), checkinId, msg.role, msg.text, JSON.stringify(msg.options ?? []), deps.now()],
  );
}

export async function setComplaint(db: Db, id: string, text: string): Promise<void> {
  await db.run('UPDATE checkins SET complaint = ? WHERE id = ?', [text, id]);
}

/**
 * Date an open check-in from now, for one that is being picked up again. A check-in that already
 * has a result keeps the time it started.
 */
export async function restartCheckin(db: Db, id: string, deps: CheckinDeps = defaultDeps): Promise<void> {
  await db.run('UPDATE checkins SET started_at = ? WHERE id = ? AND ended_at IS NULL', [deps.now(), id]);
}

/** Close the check-in and store its result. */
export async function finishCheckin(
  db: Db,
  id: string,
  s: TriageSuggestion,
  deps: CheckinDeps = defaultDeps,
): Promise<void> {
  await db.run('UPDATE checkins SET ended_at = ?, light = ?, triage_suggestion = ? WHERE id = ?', [
    deps.now(),
    s.light,
    JSON.stringify(s),
    id,
  ]);
}

/** Save, or change, what the doctor said about this check-in's result. The note is trimmed and kept short. */
export async function setDoctorFeedback(
  db: Db,
  id: string,
  feedback: { verdict: DoctorVerdict; note: string },
  now: Date = new Date(),
): Promise<void> {
  await db.run('UPDATE checkins SET doctor_verdict = ?, doctor_note = ?, doctor_at = ? WHERE id = ?', [
    feedback.verdict,
    feedback.note.trim().slice(0, DOCTOR_NOTE_MAX),
    now.toISOString(),
    id,
  ]);
}

export async function getCheckin(db: Db, id: string): Promise<Checkin | null> {
  const row = await db.first<CheckinRow>('SELECT * FROM checkins WHERE id = ?', [id]);
  return row ? toCheckin(row) : null;
}

/** Remove a check-in and its whole conversation, finished or not. Nothing is left behind. */
export async function deleteCheckin(db: Db, id: string): Promise<void> {
  await db.tx(async () => {
    await db.run('DELETE FROM messages WHERE checkin_id = ?', [id]);
    await db.run('DELETE FROM checkins WHERE id = ?', [id]);
  });
}

/** The messages of a check-in, in the order they were sent. */
export async function messagesFor(db: Db, checkinId: string): Promise<CheckinMessage[]> {
  // rowid is insertion order, so messages stamped with the same instant keep their order.
  const rows = await db.all<MessageRow>(
    'SELECT * FROM messages WHERE checkin_id = ? ORDER BY at, rowid',
    [checkinId],
  );
  return rows.map(toMessage);
}

/** Check-ins, newest first by start time, optionally only one member's and/or one light. */
export async function listCheckins(
  db: Db,
  filter?: { memberId?: string; light?: Light },
): Promise<Checkin[]> {
  const where: string[] = [];
  const args: unknown[] = [];
  if (filter?.memberId !== undefined) {
    where.push('member_id = ?');
    args.push(filter.memberId);
  }
  if (filter?.light !== undefined) {
    where.push('light = ?');
    args.push(filter.light);
  }
  const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const rows = await db.all<CheckinRow>(
    `SELECT * FROM checkins ${clause} ORDER BY started_at DESC, rowid DESC`,
    args,
  );
  return rows.map(toCheckin);
}

/** The member's newest check-in that has no result yet, so a closed chat can be resumed. */
export async function unfinishedFor(db: Db, memberId: string): Promise<Checkin | null> {
  const row = await db.first<CheckinRow>(
    `SELECT * FROM checkins
     WHERE member_id = ? AND ended_at IS NULL
     ORDER BY started_at DESC, rowid DESC`,
    [memberId],
  );
  return row ? toCheckin(row) : null;
}

/** When, how it went and why, for the member's most recently finished check-in. */
export async function lastFinishedFor(
  db: Db,
  memberId: string,
): Promise<{ endedAt: string; light: Light; complaint: string } | null> {
  const row = await db.first<{ ended_at: string; light: Light; complaint: string }>(
    `SELECT ended_at, light, complaint FROM checkins
     WHERE member_id = ? AND ended_at IS NOT NULL
     ORDER BY ended_at DESC, rowid DESC`,
    [memberId],
  );
  return row ? { endedAt: row.ended_at, light: row.light, complaint: row.complaint } : null;
}
