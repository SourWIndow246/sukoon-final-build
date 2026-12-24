// Which screens go when the check-in on them has been deleted.

import { screensAbout } from '../../src/result/leaveDeleted';

const RESULT = 'result/[checkinId]';
const CHAT = 'chat/[memberId]';

describe('leaving a deleted check-in', () => {
  it.each([
    ['from History', ['(tabs)', RESULT], 1],
    ['from its chat', ['(tabs)', CHAT, RESULT], 2],
    ['from a chat opened on a person’s page', ['(tabs)', 'member/[id]', CHAT, RESULT], 2],
    ['after "Finish the chat"', ['(tabs)', RESULT, CHAT, RESULT], 3],
    ['with nothing underneath', [RESULT], null],
    ['with only its chat underneath', [CHAT, RESULT], null],
  ])('%s', (_name, names, count) => {
    expect(screensAbout(names)).toBe(count);
  });
});
