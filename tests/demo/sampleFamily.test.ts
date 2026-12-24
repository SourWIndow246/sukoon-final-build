/** @jest-environment node */
// The fictional sample family for demos: eleven people, a few past check-ins and a prescription, all
// under ids that start with "sample-", so removing them can never touch a real member.

import { listCheckins, messagesFor } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { getMember, listMembers, saveMember } from '../../src/db/members';
import { migrate } from '../../src/db/migrations';
import { listPrescriptions } from '../../src/db/prescriptions';
import { getSetting } from '../../src/db/settings';
import { hasSampleFamily, loadSampleFamily, removeSampleFamily } from '../../src/demo/sampleFamily';
import { bloodRelativeHistory, familyLayers } from '../../src/domain/family';
import type { Lang } from '../../src/domain/types';
import { relationLabel } from '../../src/i18n/labels';
import { ageGroupOf, FACES } from '../../src/ui/faces';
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

const LANGS: Lang[] = ['English', 'Hindi', 'Hinglish'];
const DEVANAGARI = /[\u0900-\u097f]/;

describe('loadSampleFamily', () => {
  it('adds eleven people across four generations', async () => {
    await expect(loadSampleFamily(db, 'English', NOW)).resolves.toBe('loaded');

    const people = await listMembers(db, NOW);
    expect(people.map((p) => p.name)).toEqual(['Savitri', 'Vinod', 'Kamla', 'Shanta', 'Rajesh', 'Meena', 'Suresh', 'Anita', 'Isha', 'Aarav', 'Tara']);
    expect(people.every((p) => p.id.startsWith('sample-'))).toBe(true);
    expect(familyLayers(people).map((row) => row.map((p) => p.name))).toEqual([
      ['Savitri'],
      ['Vinod', 'Kamla', 'Shanta'],
      ['Rajesh', 'Meena', 'Suresh', 'Anita'],
      ['Isha', 'Aarav', 'Tara'],
    ]);
  });

  it('has three couples, linked from both sides, and an uncle with a family of his own', async () => {
    await loadSampleFamily(db, 'English', NOW);
    const people = await listMembers(db, NOW);
    const by = new Map(people.map((p) => [p.id, p]));

    const couples = people.flatMap((p) => p.partnerIds.map((id) => [p.name, by.get(id)?.name]));
    expect(couples).toEqual([
      ['Vinod', 'Kamla'], ['Kamla', 'Vinod'], ['Rajesh', 'Meena'], ['Meena', 'Rajesh'], ['Suresh', 'Anita'], ['Anita', 'Suresh'],
    ]);
    expect(by.get('sample-tara')?.parentIds).toEqual(['sample-chacha', 'sample-chachi']);
    expect(by.get('sample-chacha')?.parentIds).toEqual(by.get('sample-papa')?.parentIds);
  });

  it('has diabetes to trace, from the great-grandmother down to Isha and Aarav', async () => {
    await loadSampleFamily(db, 'English', NOW);
    const history = bloodRelativeHistory('sample-isha', await listMembers(db, NOW));

    expect(history.filter((note) => note.condition === 'diabetes').map((note) => [note.relative, note.kin])).toEqual([
      ['Rajesh', 'parent'],
      ['Vinod', 'grandparent'],
      ['Savitri', 'great-grandparent'],
    ]);
  });

  it('remembers Savitri, and gives baby Tara her age in months', async () => {
    await loadSampleFamily(db, 'English', NOW);
    expect(await getMember(db, 'sample-pardadi', NOW)).toMatchObject({ passedAway: true, age: 88 });
    expect(await getMember(db, 'sample-tara', NOW)).toMatchObject({ age: 0, ageMonths: 8, kind: 'Child' });
  });

  // Mummy, 48, used to be drawn as a schoolgirl and Dadi, 74, as a young woman.
  it('gives everyone a face of their own that fits their age', async () => {
    await loadSampleFamily(db, 'English', NOW);
    const people = await listMembers(db, NOW);
    for (const p of people) expect([p.name, FACES[p.face]?.ageGroup]).toEqual([p.name, ageGroupOf(p.age)]);
    expect(new Set(people.map((p) => p.face)).size).toBe(11);
  });

  it('adds four finished practice check-ins with their conversations, and a prescription for Dada', async () => {
    await loadSampleFamily(db, 'English', NOW);

    const checkins = await listCheckins(db, {});
    expect(checkins).toHaveLength(4);
    expect(checkins.every((c) => c.practice && c.endedAt !== null && c.complaint !== '')).toBe(true);
    expect(checkins.map((c) => c.light).sort()).toEqual(['green', 'green', 'red', 'yellow']);
    for (const checkin of checkins) {
      const messages = await messagesFor(db, checkin.id);
      expect(messages.length).toBeGreaterThan(2);
      expect(messages[1]).toMatchObject({ role: 'user', text: checkin.complaint });
    }
    expect(await listPrescriptions(db, 'sample-dadaji')).toHaveLength(1);
  });

  it('dates the check-ins within the last two weeks', async () => {
    await loadSampleFamily(db, 'English', NOW);
    for (const checkin of await listCheckins(db, {})) {
      const days = (NOW.getTime() - Date.parse(checkin.startedAt)) / 86_400_000;
      expect(days).toBeGreaterThan(0);
      expect(days).toBeLessThanOrEqual(14);
    }
  });

  it.each(LANGS)('says everything in the language chosen: %s', async (lang) => {
    await loadSampleFamily(db, lang, NOW);
    const said: string[] = [];
    for (const checkin of await listCheckins(db)) {
      said.push(...(await messagesFor(db, checkin.id)).map((m) => m.text), checkin.triageSuggestion!.heading);
      if (checkin.doctorFeedback) said.push(checkin.doctorFeedback.note);
    }
    const [rx] = await listPrescriptions(db, 'sample-dadaji');
    const people = await listMembers(db);
    for (const text of [...said, rx.notes, rx.doctor, ...people.map((p) => p.name)]) expect([text, DEVANAGARI.test(text)]).toEqual([text, lang === 'Hindi']);
    // On the screen the relations read in that language too, whether stored as a known word or not.
    for (const p of people) expect(DEVANAGARI.test(relationLabel(p.relation, lang))).toBe(lang === 'Hindi');
    if (lang !== 'English') expect(said.join(' ')).not.toMatch(/\b(What|today|eating|headache)\b/);
  });

  it('speaks Hinglish when no language is given', async () => {
    await loadSampleFamily(db);
    expect((await listCheckins(db)).map((c) => c.complaint)).toContain('Halki khansi hai, bukhar nahi');
  });

  it('makes Isha "you", unless the family already has someone who is', async () => {
    await loadSampleFamily(db, 'English', NOW);
    expect(await getSetting(db, 'selfId')).toBe('sample-isha');
    await removeSampleFamily(db);
    expect(await getSetting(db, 'selfId')).toBeNull();

    await saveMember(db, member({ id: 'real-1', relation: 'Self' }));
    await loadSampleFamily(db, 'English', NOW);
    expect(await getSetting(db, 'selfId')).toBe('real-1');
  });

  it('does nothing the second time', async () => {
    await loadSampleFamily(db, 'English', NOW);
    await expect(loadSampleFamily(db, 'Hindi', NOW)).resolves.toBe('already');
    expect(await listMembers(db)).toHaveLength(11);
  });

  it('fits beside real members, however many there are', async () => {
    for (let i = 1; i <= 5; i++) await saveMember(db, member({ id: `real-${i}` }));
    await expect(loadSampleFamily(db, 'English', NOW)).resolves.toBe('loaded');
    expect(await listMembers(db)).toHaveLength(16);
  });

  it('leaves no half of a family behind when it cannot finish', async () => {
    await saveMember(db, member({ id: 'real-1' }));
    const full = { ...db, run: (sql: string, args?: unknown[]) => (/INSERT INTO prescriptions/.test(sql) ? Promise.reject(new Error('disk full')) : db.run(sql, args)) };

    await expect(loadSampleFamily(full, 'English', NOW)).rejects.toThrow('disk full');

    expect((await listMembers(db)).map((m) => m.id)).toEqual(['real-1']);
    expect(await db.all('SELECT id FROM checkins')).toEqual([]);
  });
});

describe('removeSampleFamily', () => {
  it('takes away only the sample people and their check-ins and prescription', async () => {
    await saveMember(db, member({ id: 'real-1', name: 'Real' }));
    await loadSampleFamily(db, 'English', NOW);
    expect(await hasSampleFamily(db)).toBe(true);

    await removeSampleFamily(db);

    expect((await listMembers(db)).map((p) => p.id)).toEqual(['real-1']);
    expect(await listCheckins(db, {})).toEqual([]);
    expect(await listPrescriptions(db, 'sample-dadaji')).toEqual([]);
    expect(await hasSampleFamily(db)).toBe(false);
  });

  it('keeps a real member linked to a sample parent, without the link', async () => {
    await loadSampleFamily(db, 'English', NOW);
    await saveMember(db, member({ id: 'real-kid', parentIds: ['sample-papa'] }));

    await removeSampleFamily(db);

    expect((await getMember(db, 'real-kid'))!.parentIds).toEqual([]);
  });
});
