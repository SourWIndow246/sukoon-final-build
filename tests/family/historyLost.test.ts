import { historyLost } from '../../src/family/facts';
import { member } from '../db/fixtures';

// Two people can share a name, as a grandson named for his grandfather does.
const family = [
  member({ id: 'g', name: 'Ram', conditions: ['Diabetes'] }),
  member({ id: 'dad', name: 'Vinod', parentIds: ['g'], parentKinds: { g: 'birth' } }),
  member({ id: 'kid', name: 'Asha', parentIds: ['dad'], parentKinds: { dad: 'birth' } }),
  member({ id: 'bro', name: 'Ram', familyFlags: [], conditions: ['Diabetes'], parentIds: ['dad'], parentKinds: { dad: 'birth' } }),
];

test('a relative who goes is named even when somebody who stays has the same name', () => {
  expect(historyLost('g', family)).toContainEqual({ id: 'kid', name: 'Asha', relatives: ['Ram'] });
});
