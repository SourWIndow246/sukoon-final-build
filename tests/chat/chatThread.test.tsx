// The thread under the light box. Here it is drawn from a ready-made chat state, so the test
// decides exactly what changed between two draws: the buttons for a question must come in once for
// that question, whatever else is added to the thread around them.

import { fireEvent, render, screen } from '@testing-library/react-native';

import type { CareChat, ChatMessage } from '../../src/chat/useCareChat';
import { ChatThread, scrollTarget } from '../../src/chat/ChatThread';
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
    kind: 'practice',
    options: [],
    answered: 0,
    expected: 8,
    result: undefined,
    checkinId: 'c1',
    busy: false,
    error: null,
    resumable: null,
    unsaved: false,
    canUndo: false,
    canPick: () => true,
    pick: jest.fn().mockResolvedValue(true),
    undoLast: jest.fn().mockResolvedValue(undefined),
    send: jest.fn().mockResolvedValue(true),
    retry: jest.fn().mockResolvedValue(undefined),
    continueLast: jest.fn().mockResolvedValue(undefined),
    startFresh: jest.fn().mockResolvedValue(undefined),
    startNew: jest.fn().mockResolvedValue(undefined),
    carryOnPractice: jest.fn().mockResolvedValue(undefined),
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

// Device check D1: after a typed answer the keyboard stayed open over the answer buttons, and a
// parent would not know they were there. When buttons or the result arrive, the keyboard goes.
describe('ChatThread keyboard', () => {
  const { Keyboard } = jest.requireActual('react-native') as typeof import('react-native');
  let dismiss: jest.SpyInstance;
  beforeEach(() => {
    dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => undefined);
  });
  afterEach(() => dismiss.mockRestore());

  it('closes the keyboard when a question with buttons arrives', async () => {
    const view = await render(thread(chatWith({ messages: QUESTION_ONE, options: [] })));
    dismiss.mockClear();

    await view.rerender(
      thread(chatWith({ messages: [...QUESTION_ONE, user(2, 'since morning'), assistant(3, 'How bad?')], options: ['Mild', 'Severe'] })),
    );

    expect(dismiss).toHaveBeenCalled();
  });

  it('closes the keyboard when the result arrives', async () => {
    const view = await render(thread(chatWith({ messages: QUESTION_ONE, options: [] })));
    dismiss.mockClear();

    await view.rerender(
      thread(
        chatWith({
          messages: [...QUESTION_ONE, user(2, 'Mild'), assistant(3, 'Thank you.')],
          options: [],
          result: { light: 'yellow', heading: 'See a doctor today', doNow: [], takeAlong: [], practice: true } as unknown as CareChat['result'],
        }),
      ),
    );

    expect(dismiss).toHaveBeenCalled();
  });

  it('leaves the keyboard open for a question answered in words', async () => {
    const view = await render(thread(chatWith({ messages: QUESTION_ONE, options: [] })));
    dismiss.mockClear();

    await view.rerender(
      thread(chatWith({ messages: [...QUESTION_ONE, user(2, 'stomach ache'), assistant(3, 'Since when?')], options: [] })),
    );

    expect(dismiss).not.toHaveBeenCalled();
  });

  it.each([
    [true, 'Practice result'],
    [false, 'AI suggestion — not a medical assessment'],
  ])('tags a finished chat (practice: %s) as "%s" in the light box', async (practice, tag) => {
    const result = { light: 'yellow', heading: 'See a doctor today', doNow: [], takeAlong: [], practice } as unknown as CareChat['result'];

    await render(thread(chatWith({ messages: QUESTION_ONE, options: [], result })));

    expect(screen.getByText(tag)).toBeOnTheScreen();
    expect(screen.queryByText(tag === 'Practice result' ? 'AI suggestion — not a medical assessment' : 'Practice result')).not.toBeOnTheScreen();
  });
});

describe('ChatThread speaker buttons', () => {
  it('has no speaker on each message: reading aloud is one switch at the top of the chat', async () => {
    await render(
      <ThemeProvider>
        <ChatThread
          chat={chatWith({ messages: [assistant(1, 'Kya hua?'), user(2, 'bukhar'), assistant(3, 'Kab se?')] })}
          onOpenResult={jest.fn()}
          onStartNew={jest.fn()}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText('Kab se?')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Read aloud' })).not.toBeOnTheScreen();
  });
});

describe('ChatThread scrolling to the question', () => {
  it('brings a question with buttons to the top, so its buttons cannot push it out of sight', () => {
    expect(scrollTarget({ questionY: 420, buttons: true })).toEqual({ y: 412 });
  });

  it('brings the top of the finished card into view, not its last button', () => {
    expect(scrollTarget({ questionY: 420, buttons: false, finished: true, resultY: 900 })).toEqual({ y: 892 });
  });

  it('waits until the finished card has been laid out', () => {
    expect(scrollTarget({ questionY: 420, buttons: false, finished: true })).toBe('wait');
  });

  it('goes to the end for anything else: a question answered in words', () => {
    expect(scrollTarget({ questionY: 420, buttons: false })).toBe('end');
    expect(scrollTarget({ questionY: null, buttons: false })).toBe('end');
  });

  it('waits, rather than going to the end first, until the question has been laid out', () => {
    expect(scrollTarget({ questionY: null, buttons: true })).toBe('wait');
  });

  it('never scrolls above the top', () => {
    expect(scrollTarget({ questionY: 3, buttons: true })).toEqual({ y: 0 });
  });
});

describe('ChatThread keeps earlier questions where they are', () => {
  it('leaves an earlier question in the same place when a newer one arrives, so it does not rise in again', async () => {
    const first = [assistant(1, 'Kya hua?'), user(2, 'bukhar'), assistant(3, 'Kab se?')];
    const view = await render(thread(chatWith({ messages: first })));
    expect(screen.getByTestId('question-3')).toBeOnTheScreen();

    await view.rerender(thread(chatWith({ messages: [...first, user(4, 'kal se'), assistant(5, 'Aur kuch?')] })));

    expect(screen.getByTestId('question-3')).toBeOnTheScreen();
    expect(screen.getByTestId('question-5')).toBeOnTheScreen();
  });
});

describe('ChatThread when Sukoon could not reply', () => {
  it('offers the practice chat beside Try again in a smart chat', async () => {
    const chat = chatWith({ kind: 'ai', error: 'reply' });
    await render(thread(chat));

    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Carry on with practice chat' }));
    expect(chat.carryOnPractice).toHaveBeenCalledTimes(1);
  });

  it('offers only Try again in a practice chat', async () => {
    await render(thread(chatWith({ kind: 'practice', error: 'reply' })));

    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Carry on with practice chat' })).not.toBeOnTheScreen();
  });
});

describe('ChatThread typing dots', () => {
  const dots = () => screen.queryByLabelText('Sukoon is writing…');

  it('shows them while Sukoon works on a reply to what the person said', async () => {
    await render(thread(chatWith({ messages: [...QUESTION_ONE, user(2, 'A headache')], busy: true })));

    expect(dots()).toBeOnTheScreen();
  });

  it('shows them while the first question is on its way', async () => {
    await render(thread(chatWith({ messages: [], busy: true })));

    expect(dots()).toBeOnTheScreen();
  });

  it('does not show them once Sukoon has had its turn', async () => {
    await render(thread(chatWith({ messages: QUESTION_ONE, busy: true })));

    expect(dots()).toBeNull();
  });

  it('does not show them when nothing is on its way', async () => {
    await render(thread(chatWith({ messages: [...QUESTION_ONE, user(2, 'A headache')], busy: false })));

    expect(dots()).toBeNull();
  });

  it('shows the failed-reply notice instead of them', async () => {
    await render(thread(chatWith({ kind: 'ai', messages: [...QUESTION_ONE, user(2, 'A headache')], busy: true, error: 'reply' })));

    expect(dots()).toBeNull();
  });
});

// Bugs-1: the next words may be an emergency, so nothing but an empty box or a result may hold them back.
describe('ChatThread composer', () => {
  it.each([
    ['a reply is on its way', { busy: true }],
    ['a reply failed', { error: 'reply' }],
    ['the smart chat has reached its limit', { kind: 'ai', error: 'limit' }],
  ] as const)('takes what is typed while %s', async (_when, state) => {
    const chat = chatWith({ messages: [...QUESTION_ONE, user(2, 'A headache')], ...state });
    await render(thread(chat));

    await fireEvent.changeText(screen.getByTestId('composer-input'), 'he cannot breathe');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));

    expect(chat.send).toHaveBeenCalledWith('he cannot breathe');
  });

  it('sends a tapped answer through `pick`, which ignores the second tap of a double tap', async () => {
    const chat = chatWith({ messages: QUESTION_ONE, options: ['Mild'] });
    await render(thread(chat));

    await fireEvent.press(screen.getByRole('button', { name: 'Mild' }));

    expect(chat.pick).toHaveBeenCalledWith('Mild');
    expect(chat.send).not.toHaveBeenCalled();
  });
});

describe('ChatThread finished card', () => {
  it.each([
    ['English', 'See the full result', 'Start a new check-in'],
    ['Hindi', 'पूरा नतीजा देखें', 'नई बातचीत शुरू करें'],
    ['Hinglish', 'Poora nateeja dekhein', 'Nayi baatcheet shuru karein'],
  ] as const)('speaks %s on its buttons, like the rest of the chat', async (lang, open, fresh) => {
    const result = { light: 'green', heading: 'Rest at home', practice: true } as unknown as CareChat['result'];
    await render(thread(chatWith({ lang, messages: QUESTION_ONE, result })));

    expect(screen.getByRole('button', { name: open })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: fresh })).toBeOnTheScreen();
  });
});
