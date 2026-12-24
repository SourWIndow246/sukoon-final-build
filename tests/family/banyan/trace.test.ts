import { trace, type TreePerson } from '../../../src/family/banyan';
import { CASES, ELEVEN, family } from './families';

const SICK = ['Savitri', 'Vinod', 'Rajesh'];
const conditions = (ids: string[]) => (p: TreePerson) => (ids.includes(p.id) ? ['diabetes'] : []);

describe('trace', () => {
  test('gives who has it, who descends from them, and the limbs from the root up', () => {
    const t = trace(ELEVEN, conditions(SICK), 'diabetes');
    expect(t.has).toEqual(SICK);
    expect(t.family).toEqual(['Suresh', 'Isha', 'Kabir', 'Tara']);
    expect(t.steps.map((s) => [s.childId, s.parentIds, s.has, s.order])).toEqual([
      ['Vinod', ['Savitri'], true, 0],
      ['Suresh', ['Vinod'], false, 1],
      ['Rajesh', ['Vinod'], true, 1],
      ['Isha', ['Rajesh'], false, 2],
      ['Kabir', ['Rajesh'], false, 2],
      ['Tara', ['Rajesh'], false, 2],
    ]);
    expect(t.limbs).toEqual(t.steps.map((s) => s.key));
    expect(new Set(t.limbs).size).toBe(6);
  });

  test('goes through a parent who does not have it', () => {
    const t = trace(ELEVEN, conditions(['Raghu', 'Isha']), 'diabetes');
    expect(t.family).toEqual(expect.arrayContaining(['Vinod', 'Rajesh']));
    expect(t.steps.find((s) => s.childId === 'Isha')).toMatchObject({ has: true, order: 2 });
  });

  test('never follows a step link', () => {
    expect(trace(CASES.adopted, conditions(['ma']), 'diabetes')).toMatchObject({ has: ['ma'], family: [], limbs: [] });
    const t = trace(CASES.stepMother, conditions(['step']), 'diabetes');
    expect(t.family).toEqual(['half']);
  });

  test('someone who only has it noted in the family is kept apart from someone who has it', () => {
    const noted = (p: TreePerson) => (['Kamla', 'Vinod', 'Meena'].includes(p.id) ? ['diabetes'] : []);
    const t = trace(ELEVEN, conditions(SICK), 'diabetes', noted);
    expect(t.noted).toEqual(['Kamla', 'Meena']);
    expect(t.has).toEqual(SICK);
  });

  test('nobody has it: nothing lights up', () => {
    expect(trace(ELEVEN, conditions([]), 'diabetes')).toEqual({ has: [], family: [], noted: [], steps: [], limbs: [] });
  });

  test('a limb is never lit before the ones below it, and loops end', () => {
    for (const people of [family(120, 4, { cousins: 0.3 }), ...Object.values(CASES)]) {
      const t = trace(people, conditions([people[0].id]), 'diabetes');
      const reached = new Map(t.steps.map((s, i) => [s.childId, i]));
      t.steps.forEach((s, i) => s.parentIds.forEach((id) => expect(reached.get(id) ?? -1).toBeLessThan(i)));
    }
  });
});
