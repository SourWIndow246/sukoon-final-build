/** @jest-environment node */
// The fictional sample family for demos: five people, a few past check-ins and a prescription, all
// under ids that start with "sample-", so removing them can never touch a real member.

import { listCheckins, messagesFor } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { getMember, listMembers, saveMember } from '../../src/db/members';
import { migrate } from '../../src/db/migrations';
import { listPrescriptions } from '../../src/db/prescriptions';
import { setSetting } from '../../src/db/settings';
import { SAMPLE_NEEDS_ROOM, hasSampleFamily, loadSampleFamily, removeSampleFamily } from '../../src/demo/sampleFamily';
import { member } from '../db/fixtures';
import { createTestDb } from '../db/testDb';

const NOW = new Date(2026, 10, 4, 10, 0);
let db: OpenDb;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

afterEach(async () => {
  await db.close();
});

describe('loadSampleFamily', () => {
  it('adds Dadaji, Dadi, Papa, Mummy and Aarav, linked as a family', async () => {
    await expect(loadSampleFamily(db, NOW)).resolves.toBe('loaded');

    const people = await listMembers(db);
    expect(people.map((p) => p.name).sort()).toEqual(['Aarav', 'Dadaji', 'Dadi', 'Mummy', 'Papa']);
    expect(people.every((p) => p.id.startsWith('sample-'))).toBe(true);

    const papa = (await getMember(db, 'sample-papa'))!;
    expect(papa.age).toBe(52);
    expect([...papa.parentIds].sort()).toEqual(['sample-dadaji', 'sample-dadi']);
    expect((await getMember(db, 'sample-aarav'))!.kind).toBe('Child');
    expect((await getMember(db, 'sample-dadaji'))!.conditions).toEqual(expect.arrayContaining(['Diabetes', 'Hypertension']));
  });

  it('adds four finished practice check-ins with their conversations, and a prescription for Dadaji', async () => {
    await loadSampleFamily(db, NOW);

    const checkins = await listCheckins(db, {});
    expect(checkins).toHaveLength(4);
    expect(checkins.every((c) => c.practice && c.endedAt !== null)).toBe(true);
    expect(checkins.map((c) => c.light).sort()).toEqual(['green', 'green', 'red', 'yellow']);
    for (const checkin of checkins) expect((await messagesFor(db, checkin.id)).length).toBeGreaterThan(2);
    expect(await listPrescriptions(db, 'sample-dadaji')).toHaveLength(1);
  });

  it('dates the check-ins within the last two weeks', async () => {
    await loadSampleFamily(db, NOW);
    for (const checkin of await listCheckins(db, {})) {
      const days = (NOW.getTime() - Date.parse(checkin.startedAt)) / 86_400_000;
      expect(days).toBeGreaterThan(0);
      expect(days).toBeLessThanOrEqual(14);
    }
  });

  it('does nothing the second time', async () => {
    await loadSampleFamily(db, NOW);
    await expect(loadSampleFamily(db, NOW)).resolves.toBe('already');
    expect(await listMembers(db)).toHaveLength(5);
  });

  it('needs 5 free places on the free plan, and says so', async () => {
    await saveMember(db, member({ id: 'real-1' }));
    await expect(loadSampleFamily(db, NOW)).resolves.toBe('no-room');
    expect(SAMPLE_NEEDS_ROOM).toBe('The sample family needs 5 free places. Turn on Plus in Settings, or remove someone first.');
    expect(await listMembers(db)).toHaveLength(1);
  });

  it('fits beside real members with Plus on', async () => {
    await setSetting(db, 'plus', '1');
    await saveMember(db, member({ id: 'real-1' }));
    await expect(loadSampleFamily(db, NOW)).resolves.toBe('loaded');
    expect(await listMembers(db)).toHaveLength(6);
  });
});

describe('removeSampleFamily', () => {
  it('takes away only the sample people and their check-ins and prescription', async () => {
    await setSetting(db, 'plus', '1');
    await saveMember(db, member({ id: 'real-1', name: 'Real' }));
    await loadSampleFamily(db, NOW);
    expect(await hasSampleFamily(db)).toBe(true);

    await removeSampleFamily(db);

    expect((await listMembers(db)).map((p) => p.id)).toEqual(['real-1']);
    expect(await listCheckins(db, {})).toEqual([]);
    expect(await listPrescriptions(db, 'sample-dadaji')).toEqual([]);
    expect(await hasSampleFamily(db)).toBe(false);
  });

  it('keeps a real member linked to a sample parent, without the link', async () => {
    await setSetting(db, 'plus', '1');
    await loadSampleFamily(db, NOW);
    await saveMember(db, member({ id: 'real-kid', parentIds: ['sample-papa'] }));

    await removeSampleFamily(db);

    expect((await getMember(db, 'real-kid'))!.parentIds).toEqual([]);
  });
});
