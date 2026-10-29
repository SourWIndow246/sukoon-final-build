// The thread under the light box. Here it is drawn from a ready-made chat state, so the test
// decides exactly what changed between two draws: the buttons for a question must come in once for
// that question, whatever else is added to the thread around them.

import { render, screen } from '@testing-library/react-native';

import type { CareChat, ChatMessage } from '../../src/chat/useCareChat';
import { ChatThread } from '../../src/chat/ChatThread';
import { ThemeProvider } from '../../src/theme/ThemeProvider';

// Counts each time a set of answer buttons is put on the screen (mounted), not each time it is drawn.
const mockMounted: string[] = [];
jest.mock('../../src/chat/AnswerButtons', () => {
  const { useEffect } = jest.requireActual('react') as typeof import('react');
  const actual = jest.requireActual('../../src/chat/AnswerButtons') as typeof import('../../src/chat/AnswerButtons');
  return {
    AnswerButtons: (props: React.ComponentProps<typeof actual.AnswerButtons>) => {
      useEffect(() => {
        mockMounted.push(props.options.join('|'));
      }, []);
      return actual.AnswerButtons(props);
    },
  };
});

const assistant = (key: number, text: string): ChatMessage => ({ key, role: 'assistant', text });
const user = (key: number, text: string): ChatMessage => ({ key, role: 'user', text });

function chatWith(overrides: Partial<CareChat>): CareChat {
  return {
    status: 'chatting',
    member: null,
    lang: 'English',
    messages: [],
    options: [],
    answered: 0,
    expected: 8,
    result: undefined,
    checkinId: 'c1',
    busy: false,
    error: null,
    resumable: null,
    send: jest.fn().mockResolvedValue(true),
    retry: jest.fn().mockResolvedValue(undefined),
    continueLast: jest.fn().mockResolvedValue(undefined),
    startFresh: jest.fn().mockResolvedValue(undefined),
    startNew: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function thread(chat: CareChat) {
  return (
    <ThemeProvider>
      <ChatThread chat={chat} onOpenResult={jest.fn()} onStartNew={jest.fn()} />
    </ThemeProvider>
  );
}

const QUESTION_ONE = [assistant(1, 'First question?')];

beforeEach(() => {
  mockMounted.length = 0;
});

describe('ChatThread answer buttons', () => {
  it('puts the buttons for a question on the screen once', async () => {
    await render(thread(chatWith({ messages: QUESTION_ONE, options: ['A', 'B'] })));

    expect(mockMounted).toEqual(['A|B']);
    expect(screen.getByRole('button', { name: 'A' })).toBeOnTheScreen();
  });

  it('does not bring them in again because a bubble was added to the thread', async () => {
    const view = await render(thread(chatWith({ messages: QUESTION_ONE, options: ['A', 'B'] })));

    await view.rerender(thread(chatWith({ messages: [...QUESTION_ONE, user(2, 'A')], options: ['A', 'B'] })));

    expect(mockMounted).toEqual(['A|B']);
  });

  it('brings in the buttons of the next question when it arrives', async () => {
    const view = await render(thread(chatWith({ messages: QUESTION_ONE, options: ['A', 'B'] })));

    await view.rerender(thread(chatWith({ messages: [...QUESTION_ONE, user(2, 'A')], options: [] })));
    await view.rerender(
      thread(chatWith({ messages: [...QUESTION_ONE, user(2, 'A'), assistant(3, 'Second?')], options: ['C', 'D'] })),
    );

    expect(mockMounted).toEqual(['A|B', 'C|D']);
  });

  it('brings in the buttons of a question whose options happen to match the last one', async () => {
    const view = await render(thread(chatWith({ messages: QUESTION_ONE, options: ['Yes', 'No'] })));

    await view.rerender(
      thread(chatWith({ messages: [...QUESTION_ONE, user(2, 'Yes'), assistant(3, 'Again?')], options: ['Yes', 'No'] })),
    );

    expect(mockMounted).toEqual(['Yes|No', 'Yes|No']);
  });

  it('shows no buttons when the chat has none to offer', async () => {
    await render(thread(chatWith({ messages: QUESTION_ONE, options: [] })));

    expect(mockMounted).toEqual([]);
    expect(screen.queryByTestId('answer-buttons')).not.toBeOnTheScreen();
  });
});
