/** @jest-environment node */
import type { OpenDb } from '../../src/db/Db';
import { migrate } from '../../src/db/migrations';
import { removeMember, saveMember } from '../../src/db/members';
import { addPrescription, deletePrescription, getPrescription, latestPrescription, listPrescriptions, updatePrescription } from '../../src/db/prescriptions';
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

const deps = () => ({ newId: ids('rx'), now: clockOf('2026-10-30T09:00:00.000Z', '2026-10-30T09:05:00.000Z') });

const prescription = (memberId: string, visitDate: string, rest: object = {}) => ({
  memberId,
  visitDate,
  doctor: '',
  medicines: [],
  notes: '',
  photoPath: null,
  ...rest,
});

describe('addPrescription / listPrescriptions', () => {
  it('adds and lists prescriptions newest visit first, only for that member', async () => {
    const d = deps();
    await addPrescription(db, prescription('papa', '2026-08-01', { doctor: 'Dr Rao' }), d);
    await addPrescription(
      db,
      prescription('papa', '2026-10-12', {
        doctor: 'Dr Mehta',
        medicines: ['Paracetamol', 'Cetirizine'],
        notes: 'Come back in a week',
        photoPath: 'file:///data/prescriptions/a.jpg',
      }),
      d,
    );
    await addPrescription(db, prescription('dadi', '2026-10-20'), d);

    const papa = await listPrescriptions(db, 'papa');

    expect(papa).toEqual([
      {
        id: 'rx-2',
        memberId: 'papa',
        visitDate: '2026-10-12',
        doctor: 'Dr Mehta',
        medicines: ['Paracetamol', 'Cetirizine'],
        notes: 'Come back in a week',
        photoPath: 'file:///data/prescriptions/a.jpg',
        createdAt: '2026-10-30T09:05:00.000Z',
      },
      {
        id: 'rx-1',
        memberId: 'papa',
        visitDate: '2026-08-01',
        doctor: 'Dr Rao',
        medicines: [],
        notes: '',
        photoPath: null,
        createdAt: '2026-10-30T09:00:00.000Z',
      },
    ]);
    expect((await listPrescriptions(db, 'dadi')).map((p) => p.id)).toEqual(['rx-3']);
    expect(await listPrescriptions(db, 'nobody')).toEqual([]);
  });

  it('returns the id it saved under', async () => {
    expect(await addPrescription(db, prescription('papa', '2026-10-12'), deps())).toBe('rx-1');
  });

  it('puts the one added last first when two visits are on the same day', async () => {
    const d = deps();
    await addPrescription(db, prescription('papa', '2026-10-12', { doctor: 'Morning' }), d);
    await addPrescription(db, prescription('papa', '2026-10-12', { doctor: 'Evening' }), d);

    expect((await listPrescriptions(db, 'papa')).map((p) => p.doctor)).toEqual(['Evening', 'Morning']);
  });

  it('reads damaged medicine text as an empty list', async () => {
    await addPrescription(db, prescription('papa', '2026-10-12'), deps());
    await db.run("UPDATE prescriptions SET medicines = 'not json'");

    expect((await listPrescriptions(db, 'papa'))[0].medicines).toEqual([]);
  });
});

describe('latestPrescription', () => {
  it('is null with none', async () => {
    expect(await latestPrescription(db, 'papa')).toBeNull();
  });

  it('is the newest visit', async () => {
    const d = deps();
    await addPrescription(db, prescription('papa', '2026-10-12', { doctor: 'Newer' }), d);
    await addPrescription(db, prescription('papa', '2026-08-01', { doctor: 'Older' }), d);

    expect((await latestPrescription(db, 'papa'))?.doctor).toBe('Newer');
  });
});

describe('removeMember with prescriptions', () => {
  it("removeMember deletes the member's prescriptions and returns their photo paths", async () => {
    await saveMember(db, member({ id: 'papa' }));
    await saveMember(db, member({ id: 'dadi' }));
    const d = deps();
    await addPrescription(db, prescription('papa', '2026-10-12', { photoPath: 'file:///p/one.jpg' }), d);
    await addPrescription(db, prescription('papa', '2026-09-01'), d); // no photo
    await addPrescription(db, prescription('papa', '2026-08-01', { photoPath: 'file:///p/two.jpg' }), d);
    await addPrescription(db, prescription('dadi', '2026-10-20', { photoPath: 'file:///p/dadi.jpg' }), d);

    const paths = await removeMember(db, 'papa');

    expect([...paths].sort()).toEqual(['file:///p/one.jpg', 'file:///p/two.jpg']);
    expect(await listPrescriptions(db, 'papa')).toEqual([]);
    expect((await listPrescriptions(db, 'dadi')).map((p) => p.photoPath)).toEqual(['file:///p/dadi.jpg']);
  });

  it('returns no paths for a member with no prescriptions', async () => {
    await saveMember(db, member({ id: 'papa' }));

    expect(await removeMember(db, 'papa')).toEqual([]);
  });

  it('keeps the prescriptions, and returns nothing, when the removal fails', async () => {
    await saveMember(db, member({ id: 'papa' }));
    await addPrescription(db, prescription('papa', '2026-10-12', { photoPath: 'file:///p/one.jpg' }), deps());
    const breaksOnMemberDelete = {
      ...db,
      run: (sql: string, args?: unknown[]) =>
        /DELETE FROM members\b/.test(sql) ? Promise.reject(new Error('disk full')) : db.run(sql, args),
    };

    await expect(removeMember(breaksOnMemberDelete, 'papa')).rejects.toThrow('disk full');

    expect(await listPrescriptions(db, 'papa')).toHaveLength(1);
  });
});

describe('correcting a prescription', () => {
  const PHOTO = 'file:///p/one.jpg';
  const sealed = async () => (await db.all<{ name: string }>('SELECT name FROM prescription_photos ORDER BY name')).map((row) => row.name);
  const seal = (name: string) => db.run('INSERT INTO prescription_photos (name, data) VALUES (?, ?)', [name, 'UEhPVE8=']);

  it('changes what was typed, even whose it is, and keeps when it was first saved', async () => {
    const id = await addPrescription(db, prescription('papa', '2026-10-12', { medicines: ['Wrong'] }), deps());

    const right = prescription('dadi', '2026-10-11', { doctor: 'Dr Rao', medicines: ['Dolo'], notes: 'After food' });
    expect(await updatePrescription(db, id, right)).toBeNull();

    expect(await listPrescriptions(db, 'papa')).toEqual([]);
    expect(await getPrescription(db, id)).toEqual({ id, ...right, createdAt: '2026-10-30T09:00:00.000Z' });
  });

  it('leaves the photo alone when it was not changed', async () => {
    const id = await addPrescription(db, prescription('papa', '2026-10-12', { photoPath: PHOTO }), deps());
    await seal('one.jpg');

    expect(await updatePrescription(db, id, prescription('papa', '2026-10-13', { photoPath: PHOTO }))).toBeNull();

    expect(await sealed()).toEqual(['one.jpg']);
  });

  it('drops the old photo when it was replaced or taken off, and says which file that was', async () => {
    const id = await addPrescription(db, prescription('papa', '2026-10-12', { photoPath: PHOTO }), deps());
    await seal('one.jpg');
    await seal('two.jpg');

    expect(await updatePrescription(db, id, prescription('papa', '2026-10-12', { photoPath: 'file:///p/two.jpg' }))).toBe(PHOTO);
    expect(await sealed()).toEqual(['two.jpg']);

    expect(await updatePrescription(db, id, prescription('papa', '2026-10-12'))).toBe('file:///p/two.jpg');
    expect(await sealed()).toEqual([]);
  });

  it('keeps the old photo and the old words when the change cannot be saved', async () => {
    const id = await addPrescription(db, prescription('papa', '2026-10-12', { photoPath: PHOTO }), deps());
    await seal('one.jpg');
    const full = { ...db, run: (sql: string, args?: unknown[]) => (/DELETE FROM prescription_photos/.test(sql) ? Promise.reject(new Error('disk full')) : db.run(sql, args)) };

    await expect(updatePrescription(full, id, prescription('papa', '2026-10-13'))).rejects.toThrow('disk full');

    expect(await getPrescription(db, id)).toMatchObject({ visitDate: '2026-10-12', photoPath: PHOTO });
  });

  it('says so when the prescription is not there any more', async () => {
    await expect(updatePrescription(db, 'gone', prescription('papa', '2026-10-12'))).rejects.toThrow();
    expect(await getPrescription(db, 'gone')).toBeNull();
  });
});

describe('deletePrescription', () => {
  it('removes it with its photo, and no other', async () => {
    const d = deps();
    const id = await addPrescription(db, prescription('papa', '2026-10-12', { photoPath: 'file:///p/one.jpg' }), d);
    const other = await addPrescription(db, prescription('papa', '2026-09-12', { photoPath: 'file:///p/two.jpg' }), d);
    for (const name of ['one.jpg', 'two.jpg']) await db.run('INSERT INTO prescription_photos (name, data) VALUES (?, ?)', [name, 'eA==']);

    expect(await deletePrescription(db, id)).toBe('file:///p/one.jpg');

    expect((await listPrescriptions(db, 'papa')).map((p) => p.id)).toEqual([other]);
    expect(await db.all('SELECT name FROM prescription_photos')).toEqual([{ name: 'two.jpg' }]);
    expect((await latestPrescription(db, 'papa'))?.id).toBe(other);
  });

  it('does nothing for one that is not there', async () => {
    expect(await deletePrescription(db, 'gone')).toBeNull();
  });
});
