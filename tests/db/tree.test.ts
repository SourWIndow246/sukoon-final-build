/** @jest-environment node */
// What the family tree is made of, as stored: couples, parents by birth and step parents, people who
// have died, birth dates and ages that move on.

import type { OpenDb } from '../../src/db/Db';
import { getMember, linkParent, linkPartners, listMembers, removeMember, saveMember, saveParentOf, removeParentLink, unlinkPartners } from '../../src/db/members';
import { migrate } from '../../src/db/migrations';
import { getSetting, setSetting } from '../../src/db/settings';
import { toMember } from '../../src/domain/memberForm';
import { member } from './fixtures';
import { createTestDb } from './testDb';

// The native module behind randomUUID does not exist under Jest.
jest.mock('expo-crypto', () => ({ randomUUID: () => 'from-expo-crypto' }));

let db: OpenDb;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

afterEach(async () => {
  await db.close();
});

const partnersOf = async (id: string) => (await getMember(db, id))?.partnerIds;
const couples = () => db.all('SELECT a_id, b_id FROM member_partners');
const save = async (...ids: string[]) => {
  for (const id of ids) await saveMember(db, member({ id }));
};

describe('linkPartners / unlinkPartners', () => {
  it('shows on both people, whichever way round it was linked', async () => {
    await save('papa', 'mummy');

    await linkPartners(db, 'papa', 'mummy');

    expect(await partnersOf('papa')).toEqual(['mummy']);
    expect(await partnersOf('mummy')).toEqual(['papa']);
    expect((await listMembers(db)).map((m) => m.partnerIds)).toEqual([['mummy'], ['papa']]);
  });

  it('keeps one link however often, and from whichever side, a couple is linked', async () => {
    await save('papa', 'mummy');

    await linkPartners(db, 'papa', 'mummy');
    await linkPartners(db, 'mummy', 'papa');

    expect(await couples()).toEqual([{ a_id: 'mummy', b_id: 'papa' }]);
  });

  it('keeps a second marriage after the first', async () => {
    await save('nana', 'zoya', 'asha');

    await linkPartners(db, 'nana', 'zoya');
    await linkPartners(db, 'asha', 'nana');

    expect(await partnersOf('nana')).toEqual(['zoya', 'asha']);
  });

  it('lets go from either side, and leaves other couples alone', async () => {
    await save('papa', 'mummy', 'chacha', 'chachi');
    await linkPartners(db, 'papa', 'mummy');
    await linkPartners(db, 'chacha', 'chachi');

    await unlinkPartners(db, 'papa', 'mummy');

    expect(await partnersOf('papa')).toEqual([]);
    expect(await partnersOf('mummy')).toEqual([]);
    expect(await partnersOf('chacha')).toEqual(['chachi']);
  });

  it('refuses to link someone to themself, or to someone who is not there', async () => {
    await save('papa');

    await expect(linkPartners(db, 'papa', 'papa')).rejects.toThrow();
    await expect(linkPartners(db, 'papa', 'nobody')).rejects.toThrow();
    expect(await couples()).toEqual([]);
  });

  it('refuses a parent or grandparent as a partner, from either side', async () => {
    await save('dadi');
    await saveMember(db, member({ id: 'papa', parentIds: ['dadi'], parentKinds: { dadi: 'step' } }));
    await saveMember(db, member({ id: 'kid', parentIds: ['papa'] }));

    await expect(linkPartners(db, 'kid', 'papa')).rejects.toThrow();
    await expect(linkPartners(db, 'papa', 'kid')).rejects.toThrow();
    await expect(linkPartners(db, 'papa', 'dadi')).rejects.toThrow();
    await expect(linkPartners(db, 'dadi', 'kid')).rejects.toThrow();
    expect(await couples()).toEqual([]);
  });
});

describe('saveMember and couples', () => {
  it('saves the partners a form holds, and lets go of the ones taken off it', async () => {
    await save('mummy', 'asha');
    await saveMember(db, member({ id: 'papa', partnerIds: ['mummy'] }));
    expect(await partnersOf('mummy')).toEqual(['papa']);

    await saveMember(db, member({ id: 'papa', partnerIds: ['asha'] }));

    expect(await partnersOf('papa')).toEqual(['asha']);
    expect(await partnersOf('mummy')).toEqual([]);
  });

  it("does not touch a partner's own other links", async () => {
    await save('mummy', 'first');
    await linkPartners(db, 'mummy', 'first');

    await saveMember(db, member({ id: 'papa', partnerIds: ['mummy', 'mummy', 'papa'] }));

    expect(await partnersOf('mummy')).toEqual(['first', 'papa']);
    expect(await partnersOf('papa')).toEqual(['mummy']);
  });

  it('keeps the order of the marriages when the person is saved again', async () => {
    await save('zoya', 'asha', 'nana');
    await linkPartners(db, 'nana', 'zoya');
    await linkPartners(db, 'nana', 'asha');

    const nana = await getMember(db, 'nana');
    await saveMember(db, { ...nana!, name: 'Nana' });

    expect(await partnersOf('nana')).toEqual(['zoya', 'asha']);
  });
});

describe('parents by birth and step parents', () => {
  it('keeps the kind of each parent through a save, and through an edit of something else', async () => {
    await save('mummy', 'papa', 'ravi');
    await saveMember(db, member({ id: 'kid', parentIds: ['mummy', 'ravi', 'papa'], parentKinds: { mummy: 'birth', ravi: 'step', papa: 'birth' } }));

    const kid = await getMember(db, 'kid');
    expect(kid?.parentIds).toEqual(['mummy', 'ravi', 'papa']);
    expect(kid?.parentKinds).toEqual({ mummy: 'birth', ravi: 'step', papa: 'birth' });

    await saveMember(db, { ...kid!, name: 'Kiddo' });
    expect((await getMember(db, 'kid'))?.parentKinds).toEqual({ mummy: 'birth', ravi: 'step', papa: 'birth' });
  });

  it('links one parent without touching the others, and can change what kind they are', async () => {
    await save('mummy', 'ravi');
    await saveMember(db, member({ id: 'kid', parentIds: ['mummy'] }));

    await linkParent(db, 'kid', 'ravi');
    await linkParent(db, 'kid', 'ravi', 'step');

    expect((await getMember(db, 'kid'))?.parentIds).toEqual(['mummy', 'ravi']);
    expect((await getMember(db, 'kid'))?.parentKinds).toEqual({ mummy: 'birth', ravi: 'step' });

    await removeParentLink(db, 'kid', 'mummy');
    expect((await getMember(db, 'kid'))?.parentIds).toEqual(['ravi']);
  });

  it('refuses a loop, a third parent by birth, and someone who is not there', async () => {
    await save('mummy', 'papa', 'other');
    await saveMember(db, member({ id: 'kid', parentIds: ['mummy', 'papa'] }));

    await expect(linkParent(db, 'mummy', 'kid')).rejects.toThrow();
    await expect(linkParent(db, 'kid', 'kid')).rejects.toThrow();
    await expect(linkParent(db, 'kid', 'other')).rejects.toThrow();
    await expect(linkParent(db, 'kid', 'nobody', 'step')).rejects.toThrow();
    expect((await getMember(db, 'kid'))?.parentIds).toEqual(['mummy', 'papa']);

    await linkParent(db, 'kid', 'other', 'step');
    expect((await getMember(db, 'kid'))?.parentIds).toEqual(['mummy', 'papa', 'other']);
  });

  it('refuses a husband or wife as a parent', async () => {
    await save('papa', 'mummy');
    await linkPartners(db, 'papa', 'mummy');

    await expect(linkParent(db, 'papa', 'mummy')).rejects.toThrow();
    await expect(linkParent(db, 'mummy', 'papa', 'step')).rejects.toThrow();
    expect((await listMembers(db)).map((m) => m.parentIds)).toEqual([[], []]);
  });

  // The form keeps two step parents at most, so a third linked here would be lost at the next edit.
  it('refuses a third step parent, so an edit of something else never drops one', async () => {
    await save('kid', 'one', 'two', 'three');
    await linkParent(db, 'kid', 'one', 'step');
    await linkParent(db, 'kid', 'two', 'step');
    await expect(linkParent(db, 'kid', 'three', 'step')).rejects.toThrow();
    await linkParent(db, 'kid', 'two', 'step'); // again: still one of the two

    const kid = await getMember(db, 'kid');
    await saveMember(db, toMember({ ...kid!, weightKg: 20 }, kid!));

    expect(await getMember(db, 'kid')).toMatchObject({ weightKg: 20, parentIds: ['one', 'two'], parentKinds: { one: 'step', two: 'step' } });
  });
});

describe('saveParentOf', () => {
  it('saves a new person and their link to the child together', async () => {
    await save('papa');
    await saveParentOf(db, 'papa', member({ id: 'dadi' }), 'step');
    expect(await getMember(db, 'papa')).toMatchObject({ parentIds: ['dadi'], parentKinds: { dadi: 'step' } });
    expect(await getMember(db, 'dadi')).not.toBeNull();
  });

  it('saves nobody when the link cannot be made', async () => {
    await save('a', 'b', 'papa');
    await linkParent(db, 'papa', 'a');
    await linkParent(db, 'papa', 'b');

    await expect(saveParentOf(db, 'papa', member({ id: 'third' }), 'birth')).rejects.toThrow('two parents by birth');
    await expect(saveParentOf(db, 'nobody', member({ id: 'third' }), 'birth')).rejects.toThrow('not in the family');

    expect(await getMember(db, 'third')).toBeNull();
    expect((await getMember(db, 'papa'))?.parentIds).toEqual(['a', 'b']);
  });
});

describe('removing a person', () => {
  it('takes their couple links with them, on both sides, and nobody else', async () => {
    await save('nana', 'zoya', 'asha', 'papa', 'mummy');
    await linkPartners(db, 'nana', 'zoya');
    await linkPartners(db, 'asha', 'nana');
    await linkPartners(db, 'papa', 'mummy');

    await removeMember(db, 'nana');

    expect(await partnersOf('zoya')).toEqual([]);
    expect(await partnersOf('asha')).toEqual([]);
    expect(await couples()).toHaveLength(1);
  });

  it('forgets that they were "you", but not that somebody else is', async () => {
    await save('me', 'papa');
    await setSetting(db, 'selfId', 'me');

    await removeMember(db, 'papa');
    expect(await getSetting(db, 'selfId')).toBe('me');

    await removeMember(db, 'me');
    expect(await getSetting(db, 'selfId')).toBeNull();
  });
});

describe('someone who has died', () => {
  it('stays in the family, and their age stands still', async () => {
    await saveMember(db, member({ id: 'pardadi', age: 88, passedAway: true }), new Date(2026, 11, 24));

    const later = await listMembers(db, new Date(2036, 11, 24));

    expect(later).toMatchObject([{ id: 'pardadi', age: 88, passedAway: true }]);
  });

  it('can have an age nobody knows, which stays that way when something else is changed', async () => {
    await saveMember(db, member({ id: 'pardadi', age: 75, passedAway: true, ageNotedOn: null }));
    const pardadi = await getMember(db, 'pardadi');
    await saveMember(db, { ...pardadi!, name: 'Savitri' });

    expect(await getMember(db, 'pardadi')).toMatchObject({ name: 'Savitri', ageNotedOn: null });
  });

  it('keeps the age they had when the switch is turned on, not the one typed years before', async () => {
    await saveMember(db, member({ id: 'dadaji', age: 76, ageNotedOn: '2024-12-24' }));
    const now = new Date(2026, 11, 24);
    const dadaji = await getMember(db, 'dadaji', now);
    expect(dadaji?.age).toBe(78);

    await saveMember(db, { ...dadaji!, passedAway: true }, now);

    expect((await getMember(db, 'dadaji', new Date(2030, 0, 1)))?.age).toBe(78);
  });
});

describe('ages that move on', () => {
  const day = (year: number, month: number, date: number) => new Date(year, month - 1, date, 12);

  it('counts on from the day the age was typed, however often something else is edited', async () => {
    await saveMember(db, member({ id: 'papa', age: 59, ageNotedOn: null }), day(2026, 12, 24));

    const half = await getMember(db, 'papa', day(2027, 6, 1));
    expect(half).toMatchObject({ age: 59, ageNotedOn: '2026-12-24' });
    await saveMember(db, { ...half!, name: 'Papaji' }, day(2027, 6, 1));

    const turned = await getMember(db, 'papa', day(2027, 12, 24));
    expect(turned).toMatchObject({ name: 'Papaji', age: 60, ageNotedOn: '2026-12-24' });

    // Saved again at 60: still counted from the first day, so the year is not added twice.
    await saveMember(db, { ...turned!, name: 'Papa' }, day(2027, 12, 25));
    expect((await getMember(db, 'papa', day(2028, 1, 1)))?.age).toBe(60);
    expect((await getMember(db, 'papa', day(2028, 12, 24)))?.age).toBe(61);
  });

  it('starts counting again when the age itself is corrected', async () => {
    await saveMember(db, member({ id: 'papa', age: 59, ageNotedOn: null }), day(2026, 12, 24));
    const papa = await getMember(db, 'papa', day(2027, 6, 1));

    await saveMember(db, { ...papa!, age: 64 }, day(2027, 6, 1));

    expect(await getMember(db, 'papa', day(2028, 5, 31))).toMatchObject({ age: 64, ageNotedOn: '2027-06-01' });
    expect((await getMember(db, 'papa', day(2028, 6, 1)))?.age).toBe(65);
  });

  it('keeps months for a baby, and stops giving them at two', async () => {
    await saveMember(db, member({ id: 'tara', age: 0, ageMonths: 8, ageNotedOn: null, kind: 'Child' }), day(2026, 12, 24));

    expect(await getMember(db, 'tara', day(2026, 12, 25))).toMatchObject({ age: 0, ageMonths: 8 });
    const later = await getMember(db, 'tara', day(2027, 4, 24));
    expect(later).toMatchObject({ age: 1, ageMonths: 12 });
    await saveMember(db, { ...later!, face: 1 }, day(2027, 4, 24));
    const two = await getMember(db, 'tara', day(2028, 4, 24));
    expect(two?.age).toBe(2);
    expect(two).not.toHaveProperty('ageMonths');
  });

  it('goes by the birth date when it is known', async () => {
    await saveMember(db, member({ id: 'isha', age: 3, bornOn: '2005-03-10' }));

    expect(await getMember(db, 'isha', day(2026, 12, 24))).toMatchObject({ age: 21, bornOn: '2005-03-10' });
  });

  it('makes a child who has turned 18 an adult, but not one the family marked as a child at 18 or over', async () => {
    await saveMember(db, member({ id: 'kabir', age: 17, kind: 'Child', ageNotedOn: '2026-12-24' }));
    await saveMember(db, member({ id: 'chosen', age: 30, kind: 'Child', ageNotedOn: '2026-12-24' }));

    const people = await listMembers(db, day(2028, 1, 1));

    expect(people.map((m) => m.kind)).toEqual(['Adult', 'Child']);
  });

  it('keeps someone who has turned 18 a child when the family marks them so', async () => {
    await saveMember(db, member({ id: 'kabir', age: 17, kind: 'Child', ageNotedOn: '2024-12-24' }));
    const kabir = await getMember(db, 'kabir', day(2026, 12, 24));
    expect(kabir).toMatchObject({ age: 19, kind: 'Adult' });

    await saveMember(db, { ...kabir!, kind: 'Child' }, day(2026, 12, 24));

    expect(await getMember(db, 'kabir', day(2026, 12, 24))).toMatchObject({ age: 19, kind: 'Child', ageNotedOn: '2026-12-24' });
    // Another edit later does not start the count again.
    const later = await getMember(db, 'kabir', day(2027, 6, 1));
    await saveMember(db, { ...later!, name: 'Kabir' }, day(2027, 6, 1));
    expect(await getMember(db, 'kabir', day(2027, 12, 24))).toMatchObject({ name: 'Kabir', age: 20, kind: 'Child' });
  });
});
