/** @jest-environment node */
import type { Db, OpenDb } from '../../src/db/Db';
import { addMessage, getCheckin, messagesFor, startCheckin, type CheckinDeps } from '../../src/db/checkins';
import { migrate } from '../../src/db/migrations';
import { getMember, listMembers, removeMember, saveMember } from '../../src/db/members';
import { clockOf, ids, member } from './fixtures';
import { createTestDb } from './testDb';

let db: OpenDb;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

afterEach(async () => {
  await db.close();
});

const deps = (): CheckinDeps => ({ newId: ids('x'), now: clockOf('2026-10-29T10:00:00.000Z') });
const idsOf = (rows: { id: string }[]) => rows.map((row) => row.id);

describe('saveMember / getMember', () => {
  it('round-trips every field, including the lists and the parents', async () => {
    const mother = member({ id: 'mum', name: 'Mummy' });
    const father = member({ id: 'dad', name: 'Papa' });
    const child = member({
      id: 'kid',
      name: 'Aarav',
      age: 7,
      gender: 'Male',
      kind: 'Child',
      face: 3,
      relation: 'Son',
      heightCm: 121.5,
      weightKg: 22,
      bloodGroup: 'O+',
      conditions: ['asthma', 'eczema'],
      allergies: ['peanuts'],
      medicines: ['inhaler'],
      vaccines: 'Up to date',
      familyFlags: ['diabetes'],
      parentIds: ['mum', 'dad'],
      createdAt: '2026-10-28T08:30:00.000Z',
    });
    await saveMember(db, mother);
    await saveMember(db, father);
    await saveMember(db, child);

    expect(await getMember(db, 'kid')).toEqual(child);
  });

  it('keeps the order of the parents', async () => {
    await saveMember(db, member({ id: 'kid', parentIds: ['zed', 'abe'] }));

    expect((await getMember(db, 'kid'))?.parentIds).toEqual(['zed', 'abe']);
  });

  it('gives real arrays, not undefined or null, for a member with nothing filled in', async () => {
    await saveMember(db, member({ id: 'bare' }));

    const saved = await getMember(db, 'bare');

    expect(saved?.conditions).toEqual([]);
    expect(saved?.allergies).toEqual([]);
    expect(saved?.medicines).toEqual([]);
    expect(saved?.familyFlags).toEqual([]);
    expect(saved?.parentIds).toEqual([]);
    expect(saved).not.toHaveProperty('heightCm');
    expect(saved).not.toHaveProperty('weightKg');
    expect(saved).not.toHaveProperty('bloodGroup');
  });

  it('saving again updates the member and replaces the parents', async () => {
    await saveMember(db, member({ id: 'kid', name: 'Aarav', heightCm: 120, parentIds: ['mum', 'dad'] }));

    await saveMember(db, member({ id: 'kid', name: 'Aarav S', parentIds: ['dad'] }));

    const saved = await getMember(db, 'kid');
    expect(saved?.name).toBe('Aarav S');
    expect(saved?.parentIds).toEqual(['dad']);
    expect(saved).not.toHaveProperty('heightCm'); // cleared in the second save
    expect(await listMembers(db)).toHaveLength(1);
  });

  it('stores a parent listed twice once', async () => {
    await saveMember(db, member({ id: 'kid', parentIds: ['mum', 'mum'] }));

    expect((await getMember(db, 'kid'))?.parentIds).toEqual(['mum']);
  });

  it('keeps text with quotes and Devanagari exactly as typed', async () => {
    const tricky = member({
      id: 'tricky',
      name: "D'Souza \"Bunty\"; DROP TABLE members;--",
      relation: 'मौसी',
      conditions: ['दमा', "it's mild"],
    });
    await saveMember(db, tricky);

    expect(await getMember(db, 'tricky')).toEqual(tricky);
  });

  it('returns null for a member who does not exist', async () => {
    expect(await getMember(db, 'nobody')).toBeNull();
  });
});

describe('listMembers', () => {
  it('lists everyone with their own parents, oldest profile first', async () => {
    await saveMember(db, member({ id: 'kid', parentIds: ['mum'], createdAt: '2026-10-29T09:00:00.000Z' }));
    await saveMember(db, member({ id: 'mum', createdAt: '2026-10-29T08:00:00.000Z' }));
    await saveMember(db, member({ id: 'dad', parentIds: ['gran'], createdAt: '2026-10-29T10:00:00.000Z' }));

    const all = await listMembers(db);

    expect(idsOf(all)).toEqual(['mum', 'kid', 'dad']);
    expect(all.map((m) => m.parentIds)).toEqual([[], ['mum'], ['gran']]);
  });

  it('is empty when nobody has been added', async () => {
    expect(await listMembers(db)).toEqual([]);
  });
});

describe('removeMember', () => {
  // gran is dad's parent; dad is kid's parent; dad and mum are twin's parents.
  // Dad has two check-ins (the first with two messages), mum has one.
  async function seedFamily() {
    await saveMember(db, member({ id: 'gran' }));
    await saveMember(db, member({ id: 'mum' }));
    await saveMember(db, member({ id: 'dad', parentIds: ['gran'] }));
    await saveMember(db, member({ id: 'kid', parentIds: ['dad'] }));
    await saveMember(db, member({ id: 'twin', parentIds: ['dad', 'mum'] }));

    const d = deps();
    const dad1 = await startCheckin(db, 'dad', false, d);
    await addMessage(db, dad1, { role: 'user', text: 'chest feels tight' }, d);
    await addMessage(db, dad1, { role: 'assistant', text: 'How long?', options: ['Hours', 'Days'] }, d);
    const dad2 = await startCheckin(db, 'dad', true, d);
    await addMessage(db, dad2, { role: 'user', text: 'practice' }, d);
    const mum1 = await startCheckin(db, 'mum', false, d);
    await addMessage(db, mum1, { role: 'user', text: 'headache' }, d);
    return { dad1, dad2, mum1 };
  }

  it('removes the member, their check-ins and their messages', async () => {
    const { dad1, dad2, mum1 } = await seedFamily();

    await removeMember(db, 'dad');

    expect(await getMember(db, 'dad')).toBeNull();
    expect(await getCheckin(db, dad1)).toBeNull();
    expect(await getCheckin(db, dad2)).toBeNull();
    expect(await messagesFor(db, dad1)).toEqual([]);
    expect(await messagesFor(db, dad2)).toEqual([]);
    // Nobody else's records are touched.
    expect(await getCheckin(db, mum1)).not.toBeNull();
    expect(await messagesFor(db, mum1)).toHaveLength(1);
    expect(await db.all('SELECT id FROM messages')).toHaveLength(1);
  });

  it('removes the parent links on both sides but keeps the children', async () => {
    await seedFamily();

    await removeMember(db, 'dad');

    const left = await listMembers(db);
    expect(idsOf(left)).toEqual(['gran', 'mum', 'kid', 'twin']);
    expect((await getMember(db, 'kid'))?.parentIds).toEqual([]);
    expect((await getMember(db, 'twin'))?.parentIds).toEqual(['mum']); // the other parent stays
    expect(
      await db.all('SELECT * FROM member_parents WHERE child_id = ? OR parent_id = ?', ['dad', 'dad']),
    ).toEqual([]);
  });

  it('removing a child leaves the parents and their other children linked', async () => {
    await seedFamily();

    await removeMember(db, 'kid');

    expect(idsOf(await listMembers(db))).toEqual(['gran', 'mum', 'dad', 'twin']);
    expect((await getMember(db, 'twin'))?.parentIds).toEqual(['dad', 'mum']);
    expect((await getMember(db, 'dad'))?.parentIds).toEqual(['gran']);
  });

  it('does nothing for a member who does not exist', async () => {
    await seedFamily();

    await removeMember(db, 'nobody');

    expect(await listMembers(db)).toHaveLength(5);
  });

  it('is all or nothing: if a step fails, nothing is removed', async () => {
    const { dad1 } = await seedFamily();
    const breaksOnMemberDelete: Db = {
      ...db,
      run: (sql, args) =>
        /DELETE FROM members\b/.test(sql) ? Promise.reject(new Error('disk full')) : db.run(sql, args),
    };

    await expect(removeMember(breaksOnMemberDelete, 'dad')).rejects.toThrow('disk full');

    expect(await getMember(db, 'dad')).not.toBeNull();
    expect(await getCheckin(db, dad1)).not.toBeNull();
    expect(await messagesFor(db, dad1)).toHaveLength(2);
    expect((await getMember(db, 'kid'))?.parentIds).toEqual(['dad']);
    expect((await getMember(db, 'dad'))?.parentIds).toEqual(['gran']);
  });
});

describe('gender as stored', () => {
  it('reads back every stored value unchanged, Unspecified included', async () => {
    for (const gender of ['Female', 'Male', 'Other', 'Unspecified'] as const) {
      await saveMember(db, member({ id: `m-${gender}`, gender }));
      expect((await getMember(db, `m-${gender}`))?.gender).toBe(gender);
    }
  });
});
