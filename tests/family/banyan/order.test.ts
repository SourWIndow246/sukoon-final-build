import { banyanLayout } from '../../../src/family/banyan';
import * as order from '../../../src/family/banyan/order';
import { SIZE } from './checks';
import { family } from './families';

// The first order of each row is a walk of the family. Every couple and every free way through a row
// must be in it once: one listed twice is given two places, and leaves a hole where the first was.
test('the first walk of the family places every block once', () => {
  const spy = jest.spyOn(order, 'arrange');
  for (const seed of [9, 14]) banyanLayout(family(120, seed, { secondMarriage: 0.15, cousins: 0.2, inLawParents: 0.8, shuffle: true }), SIZE);
  const calls = spy.mock.calls.map(([rows]) => rows);
  spy.mockRestore();
  expect(calls.length).toBeGreaterThan(0);
  for (const rows of calls) {
    for (const way of ['right', 'both', 'eldest'] as const) {
      const walked = order.walk(rows, way).flat();
      expect([way, walked.length]).toEqual([way, rows.flat().length]);
    }
  }
});
