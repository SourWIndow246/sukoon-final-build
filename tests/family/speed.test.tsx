// What the tree screen does once for every person must not read the whole family once for every person:
// with 500 people that took seconds on a phone.

import * as links from '../../src/family/banyan/family';
import { linkSentences, sentencesFor } from '../../src/family/facts';
import { member } from '../db/fixtures';

const members = Array.from({ length: 60 }, (_, i) =>
  member({ id: `p${i}`, name: `Person ${i}`, parentIds: i > 1 ? [`p${i - 2}`] : [], partnerIds: i === 0 ? ['p1'] : i === 1 ? ['p0'] : [] }),
);

test('the sentences for a whole family come from one reading of it', () => {
  const each = members.map((m) => linkSentences(m, members, 'English'));
  const spy = jest.spyOn(links, 'readLinks');
  const say = sentencesFor(members, 'English');
  const all = members.map(say);
  expect(spy).toHaveBeenCalledTimes(1);
  spy.mockRestore();
  expect(all).toEqual(each);
});
