/** @jest-environment node */
// What the doctor said about a check-in: one answer per check-in, which can be changed.

import { finishCheckin, getCheckin, setDoctorFeedback, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { saveMember } from '../../src/db/members';
import { member, suggestion } from './fixtures';
import { createTestDb } from './testDb';

let db: OpenDb;
let id: string;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  await saveMember(db, member({ id: 'papa' }));
  const deps = { newId: () => 'c1', now: () => '2026-11-03T10:00:00.000Z' };
  id = await startCheckin(db, 'papa', true, deps);
  await finishCheckin(db, id, suggestion('red'), deps);
});

afterEach(async () => {
  await db.close();
});

it('is empty until it is given', async () => {
  expect((await getCheckin(db, id))?.doctorFeedback).toBeNull();
});

it('keeps the answer, the note and when it was given, and can be changed', async () => {
  await setDoctorFeedback(db, id, { verdict: 'agreed', note: 'Said to come back in a week' }, new Date('2026-11-04T10:00:00Z'));
  expect((await getCheckin(db, id))?.doctorFeedback).toEqual({
    verdict: 'agreed',
    note: 'Said to come back in a week',
    at: '2026-11-04T10:00:00.000Z',
  });

  await setDoctorFeedback(db, id, { verdict: 'less', note: '' });
  expect((await getCheckin(db, id))?.doctorFeedback).toMatchObject({ verdict: 'less', note: '' });
});

it('keeps at most 300 characters of the note, trimmed', async () => {
  await setDoctorFeedback(db, id, { verdict: 'more', note: `  ${'x'.repeat(400)}  ` });
  expect((await getCheckin(db, id))?.doctorFeedback?.note).toHaveLength(300);
});

it('reads an answer it does not know as none at all', async () => {
  await db.run("UPDATE checkins SET doctor_verdict = 'maybe', doctor_at = '2026-11-04T10:00:00.000Z' WHERE id = ?", [id]);
  expect((await getCheckin(db, id))?.doctorFeedback).toBeNull();
});
