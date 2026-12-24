// What the thread shows, and where: the parts that must never be covered or scrolled away, the answer that
// stays lit, the dots that become the reply, and the layout for large text. Drawn from ready-made chat states.

import { Dimensions, Linking, ScrollView } from 'react-native';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { performAndroidHapticsAsync } from 'expo-haptics';

import { ChatThread, LIT_MS } from '../../src/chat/ChatThread';
import { ANSWER_GUARD_MS } from '../../src/chat/useCareChat';
import type { CareChat, ChatMessage } from '../../src/chat/useCareChat';
import type { Light } from '../../src/domain/types';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { keyboard } from '../ui/keyboardEvents';
import { recognition, resetRecognition } from '../voice/fakeRecognition';

let mockReduced = false;
jest.mock('../../src/ui/useReduceMotion', () => ({ useReduceMotion: () => mockReduced }));
const mockRises: (string | undefined)[] = [];
jest.mock('../../src/ui/Rise', () => {
  const actual = jest.requireActual('../../src/ui/Rise') as typeof import('../../src/ui/Rise');
  return {
    Rise: (props: import('react').ComponentProps<typeof actual.Rise>) => {
      mockRises.push(props.testID);
      return actual.Rise(props);
    },
  };
});

const mockBubbles: { text: string; instant?: boolean; unfold?: boolean }[] = [];
jest.mock('../../src/ui/Bubble', () => {
  const actual = jest.requireActual('../../src/ui/Bubble') as typeof import('../../src/ui/Bubble');
  return {
    Bubble: (props: import('react').ComponentProps<typeof actual.Bubble>) => {
      mockBubbles.push(props);
      return actual.Bubble(props);
    },
  };
});

const assistant = (key: number, text: string): ChatMessage => ({ key, role: 'assistant', text });
const user = (key: number, text: string): ChatMessage => ({ key, role: 'user', text });
const HOW_BAD = [assistant(1, 'Hello'), user(2, 'fever'), assistant(3, 'How bad is it?')];
const SEVERITY = ['Mild · usual activities okay', 'Moderate · resting more', 'Severe · cannot manage'];

function chatWith(overrides: Partial<CareChat>): CareChat {
  return {
    status: 'chatting',
    member: null,
    lang: 'English',
    messages: HOW_BAD,
    kind: 'practice',
    options: [],
    answered: 2,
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
const resultOf = (light: Light, practice = true) =>
  ({ light, heading: 'See what to do', practice }) as unknown as NonNullable<CareChat['result']>;

const onStartNew = jest.fn();
const thread = (chat: CareChat, onVoiceStart?: () => Promise<boolean>) => (
  <ThemeProvider>
    <ChatThread chat={chat} onOpenResult={jest.fn()} onStartNew={onStartNew} onReport={jest.fn()} onVoiceStart={onVoiceStart} />
  </ThemeProvider>
);
const inside = (testID: string) => within(screen.getByTestId(testID));
const hidden = { includeHiddenElements: true };

const before = Dimensions.get('window');
const phone = (change: Partial<typeof before>) => act(async () => Dimensions.set({ window: { ...before, ...change } }));

/** Where the thread was told to scroll, and whether that could be watched. */
const scrolls = (ScrollView as unknown as { prototype: { scrollTo: jest.Mock; scrollToEnd: jest.Mock } }).prototype;
const placeAt = (testID: string, y: number) =>
  fireEvent(screen.getByTestId(testID), 'layout', { nativeEvent: { layout: { x: 0, y, width: 320, height: 80 } } });
const contentGrew = () => fireEvent(screen.getByTestId('chat-thread'), 'contentSizeChange', 320, 900);
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(() => {
  mockReduced = false;
  mockRises.length = 0;
  scrolls.scrollTo.mockClear();
  scrolls.scrollToEnd.mockClear();
  mockBubbles.length = 0;
  onStartNew.mockClear();
  jest.mocked(performAndroidHapticsAsync).mockClear();
});
afterEach(async () => {
  jest.useRealTimers();
  await phone(before);
});

describe('a red result', () => {
  it.each([1, 1.3, 2, 2.6])('has Call 112 outside what scrolls, at font size %s', async (fontScale) => {
    await phone({ width: 320, height: 640, fontScale: Math.fround(fontScale) });
    await render(thread(chatWith({ result: resultOf('red') })));

    expect(inside('emergency-bar').getByRole('button', { name: 'Call 112' })).toBeOnTheScreen();
    expect(inside('chat-thread').queryByRole('button', { name: 'Call 112' })).toBeNull();
  });

  it.each([
    ['Hindi', '112 पर कॉल करें'],
    ['Hinglish', '112 par call karein'],
  ] as const)('says it in %s', async (lang, label) => {
    await render(thread(chatWith({ lang, result: resultOf('red') })));
    expect(inside('emergency-bar').getByRole('button', { name: label })).toBeOnTheScreen();
  });

  it('keeps it while the result is being saved again', async () => {
    await render(thread(chatWith({ result: resultOf('red'), unsaved: true, busy: true })));
    expect(screen.getByRole('button', { name: 'Call 112' }).props.accessibilityState.disabled).toBeFalsy();
  });

  it('is felt once, when it comes, and not when it was there already', async () => {
    const view = await render(thread(chatWith({})));
    await view.rerender(thread(chatWith({ result: resultOf('red') })));
    await view.rerender(thread(chatWith({ result: resultOf('red'), busy: true })));
    expect(performAndroidHapticsAsync).toHaveBeenCalledTimes(1);
    await view.unmount();

    jest.mocked(performAndroidHapticsAsync).mockClear();
    await render(thread(chatWith({ result: resultOf('red') })));
    expect(performAndroidHapticsAsync).not.toHaveBeenCalled();
  });

  it('has no red bar for the other lights', async () => {
    await render(thread(chatWith({ result: resultOf('yellow') })));
    expect(screen.queryByTestId('emergency-bar')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Call 112' })).toBeNull();
  });
});

describe('the lanterns and the twig', () => {
  it('are at the top, outside the thread, with the count in words', async () => {
    await render(thread(chatWith({})));

    expect(inside('chat-pinned').getByLabelText('Still listening…. 2 of 8 questions answered')).toBeOnTheScreen();
    expect(inside('chat-pinned').getByText('2 of 8 questions answered')).toBeOnTheScreen();
    expect(inside('chat-pinned').getByTestId('twig', hidden)).toBeOnTheScreen();
    expect(inside('chat-pinned').getByText('Practice conversation — not a medical assessment')).toBeOnTheScreen();
  });

  it('take less height on a short phone, and are still read out in full', async () => {
    await phone({ width: 320, height: 640 });
    await render(thread(chatWith({})));
    expect(screen.getByText('2 of 8')).toBeOnTheScreen();
    expect(screen.getByTestId('twig', hidden)).toBeOnTheScreen();
    expect(screen.getByLabelText('Still listening…. 2 of 8 questions answered')).toBeOnTheScreen();
  });

  it('opens a new leaf for each answer', async () => {
    const view = await render(thread(chatWith({ answered: 0 })));
    expect(screen.queryByTestId('twig-new-leaf', hidden)).toBeNull();
    await view.rerender(thread(chatWith({ answered: 1 })));
    expect(screen.getByTestId('twig-new-leaf', hidden)).toBeOnTheScreen();
  });

  it('make way for the keyboard, and the notice stays', async () => {
    await render(thread(chatWith({})));
    await keyboard.show(300, 800);
    expect(screen.queryByTestId('chat-status')).toBeNull();
    expect(inside('chat-pinned').getByTestId('practice-banner')).toBeOnTheScreen();
    await keyboard.hide();
    expect(screen.getByTestId('chat-status')).toBeOnTheScreen();
  });

  it('scroll with the thread when text is large, with the count and no twig', async () => {
    await phone({ width: 320, fontScale: Math.fround(1.3) });
    await render(thread(chatWith({})));

    expect(inside('chat-pinned').queryByTestId('chat-status')).toBeNull();
    expect(inside('chat-thread').getByText('2 of 8 questions answered')).toBeOnTheScreen();
    expect(screen.queryByTestId('twig', hidden)).toBeNull();
    // What the chat is stays in sight...
    expect(inside('chat-pinned').getByTestId('practice-banner')).toBeOnTheScreen();

    // ...unless the words alone would fill the phone.
    await phone({ width: 320, fontScale: 2 });
    expect(inside('chat-pinned').queryByTestId('practice-banner')).toBeNull();
    expect(inside('chat-thread').getByTestId('practice-banner')).toBeOnTheScreen();
  });

  it('say the light in words, with whether it is a practice result', async () => {
    await render(thread(chatWith({ result: resultOf('red', false), kind: 'ai' })));
    expect(
      screen.getByLabelText('Urgent. Go to hospital now. AI suggestion — not a medical assessment'),
    ).toBeOnTheScreen();
  });
});

describe('the answer that was tapped', () => {
  it('stays lit until it is in the thread, however slow that is, and the others cannot be tapped', async () => {
    let saved: (ok: boolean) => void = () => undefined;
    const pick = jest.fn(() => new Promise<boolean>((resolve) => (saved = resolve)));
    const view = await render(thread(chatWith({ options: SEVERITY, pick })));

    await fireEvent.press(screen.getByRole('button', { name: 'Moderate, resting more' }));
    // The chat takes the options away the moment it is busy.
    await view.rerender(thread(chatWith({ options: [], pick, busy: true })));

    expect(screen.getByRole('button', { name: 'Moderate, resting more' })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: 'Mild, usual activities okay' }));
    expect(pick).toHaveBeenCalledTimes(1);

    await view.rerender(thread(chatWith({ messages: [...HOW_BAD, user(4, SEVERITY[1])], busy: true, pick })));
    await act(async () => saved(true));
    await waitFor(() => expect(screen.queryByTestId('answer-buttons')).toBeNull());
    expect(screen.getByLabelText(/^You: Moderate/)).toBeOnTheScreen();
  });

  describe('when it is saved at once', () => {
    const answered = [...HOW_BAD, user(4, SEVERITY[1]), assistant(5, 'Since when?')];
    const next = { messages: answered, options: ['Today', 'Before'] };
    const lit = () => screen.queryByRole('button', { name: 'Moderate, resting more' });

    /** Tap "Moderate", and the chat has the answer and its reply before anything is drawn again. */
    async function tapAnd(after: Partial<CareChat>) {
      jest.useFakeTimers();
      const view = await render(thread(chatWith({ options: SEVERITY })));
      await fireEvent.press(screen.getByRole('button', { name: 'Moderate, resting more' }));
      await view.rerender(thread(chatWith(after)));
      return view;
    }

    it.each([false, true])('is still seen lit for a moment, and then the reply is there (reduce motion: %s)', async (reduced) => {
      mockReduced = reduced;
      await tapAnd(next);
      await wait(LIT_MS - 20);
      expect(lit()).toBeSelected();
      expect(screen.queryByText('Since when?')).toBeNull();

      await wait(20);
      expect(lit()).toBeNull();
      expect(screen.getByText('Since when?')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Today' })).toBeOnTheScreen();
    });

    it('never holds back a red', async () => {
      await tapAnd({ messages: answered, result: resultOf('red') });
      expect(screen.getByTestId('emergency-bar')).toBeOnTheScreen();
      expect(screen.getByTestId('finished-card')).toBeOnTheScreen();
      expect(lit()).toBeNull();
    });

    it('never holds back what went wrong', async () => {
      await tapAnd({ options: SEVERITY, error: 'save' });
      expect(screen.getByTestId('chat-notice')).toBeOnTheScreen();
      expect(lit()).not.toBeSelected();
    });

    it('gives the next buttons their own moment from when they are drawn, so a double tap answers one question', async () => {
      const pick = jest.fn().mockResolvedValue(true);
      await tapAnd({ ...next, pick });
      await wait(LIT_MS);

      await wait(ANSWER_GUARD_MS - 20);
      await fireEvent.press(screen.getByRole('button', { name: 'Today' }));
      expect(pick).not.toHaveBeenCalled();

      await wait(20);
      await fireEvent.press(screen.getByRole('button', { name: 'Today' }));
      expect(pick).toHaveBeenCalledWith('Today');
    });
  });

  it('is felt and lit only for a tap that counts', async () => {
    const pick = jest.fn().mockResolvedValue(true);
    const view = await render(thread(chatWith({ options: SEVERITY, pick, canPick: () => false })));
    await fireEvent.press(screen.getByRole('button', { name: 'Moderate, resting more' }));
    expect(performAndroidHapticsAsync).not.toHaveBeenCalled();
    expect(pick).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Moderate, resting more' })).not.toBeSelected();

    await view.rerender(thread(chatWith({ options: SEVERITY, pick })));
    await fireEvent.press(screen.getByRole('button', { name: 'Moderate, resting more' }));
    expect(performAndroidHapticsAsync).toHaveBeenCalledTimes(1);
    expect(pick).toHaveBeenCalledTimes(1);
  });

  it('can be tapped again when it was not taken', async () => {
    const pick = jest.fn().mockResolvedValue(false);
    await render(thread(chatWith({ options: SEVERITY, pick })));

    await fireEvent.press(screen.getByRole('button', { name: 'Mild, usual activities okay' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Mild, usual activities okay' })).not.toBeSelected());
    await fireEvent.press(screen.getByRole('button', { name: 'Mild, usual activities okay' }));
    expect(pick).toHaveBeenCalledTimes(2);
  });

  it('has a leaf that droops further the worse it is, only for "how bad is it?"', async () => {
    const view = await render(thread(chatWith({ options: SEVERITY })));
    for (const level of [0, 1, 2]) expect(screen.getByTestId(`severity-leaf-${level}`, hidden)).toBeOnTheScreen();

    await view.rerender(thread(chatWith({ options: ['Yes', 'No', 'Not sure'] })));
    expect(screen.queryByTestId('severity-leaf-0', hidden)).toBeNull();
  });
});

describe('the way back to the last answer', () => {
  it('is offered only when the chat allows it', async () => {
    const chat = chatWith({ canUndo: true });
    const view = await render(thread(chat));
    await fireEvent.press(screen.getByRole('button', { name: 'Change my last answer' }));
    expect(chat.undoLast).toHaveBeenCalledTimes(1);

    await view.rerender(thread(chatWith({ canUndo: false })));
    expect(screen.queryByRole('button', { name: 'Change my last answer' })).toBeNull();
  });
});

describe('a check-in that can only be read', () => {
  it('shows what was said, why, and a new check-in, with no box to type in', async () => {
    await render(thread(chatWith({ status: 'readonly', kind: 'ai', error: 'reply' })));

    expect(screen.getByText('How bad is it?')).toBeOnTheScreen();
    expect(screen.getByLabelText('Not finished')).toBeOnTheScreen();
    expect(screen.queryByText(/Still listening|questions answered/)).toBeNull();
    expect(screen.queryByTestId('twig', hidden)).toBeNull();
    expect(screen.getByText(/You can read this smart chat/)).toBeOnTheScreen();
    expect(screen.queryByTestId('composer-input')).toBeNull();
    expect(screen.queryByTestId('chat-notice')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Start a new check-in' }));
    expect(onStartNew).toHaveBeenCalledTimes(1);
  });
});

describe('words that were not taken', () => {
  it.each([
    ['a reply is on its way', { busy: true }, 'Not sent yet. Sukoon is still replying; send it after that.'],
    ['a reply failed', { error: 'reply' }, 'Not sent yet. First choose a button above, then send it.'],
  ] as const)('go back to the box with the reason while %s', async (_when, state, reason) => {
    const send = jest.fn().mockResolvedValue(false);
    const messages = [...HOW_BAD, user(4, 'a lot')];
    const view = await render(thread(chatWith({ messages, send, ...state })));

    await fireEvent.changeText(screen.getByTestId('composer-input'), 'also a cough');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText(reason)).toBeOnTheScreen();
    expect(screen.getByTestId('composer-input').props.value).toBe('also a cough');

    // It goes once it is no longer true.
    await view.rerender(thread(chatWith({ messages: [...messages, assistant(5, 'And since when?')], send })));
    expect(screen.queryByText(reason)).toBeNull();
  });
});

describe('when something went wrong', () => {
  it.each(['save', 'reply', 'limit'] as const)('offers 112 beside the notice for "%s"', async (error) => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(thread(chatWith({ kind: 'ai', error })));
    await fireEvent.press(inside('chat-notice').getByRole('button', { name: 'In an emergency, call 112' }));
    expect(open).toHaveBeenCalledWith('tel:112');
  });

  it.each([
    ['ai', "Sukoon couldn't reply. Check the internet and try again."],
    ['practice', "Sukoon couldn't reply. Please try again."],
  ] as const)('blames the internet only in a smart chat (%s)', async (kind, words) => {
    await render(thread(chatWith({ kind, error: 'reply' })));
    expect(screen.getByText(words)).toBeOnTheScreen();
  });
});

describe('how messages come in', () => {
  const lastOf = (text: string) => mockBubbles.filter((bubble) => bubble.text === text).pop();

  it('turns the dots into the reply once they have been seen', async () => {
    jest.useFakeTimers();
    const waiting = { messages: [...HOW_BAD, user(4, 'a lot')], busy: true };
    const view = await render(thread(chatWith(waiting)));
    await act(async () => {
      jest.advanceTimersByTime(tokens.motion.base * 3);
    });
    await view.rerender(thread(chatWith({ messages: [...waiting.messages, assistant(5, 'Since when?')] })));

    expect(screen.queryByTestId('typing-dots')).toBeNull();
    expect(lastOf('Since when?')).toMatchObject({ unfold: true, instant: false });
  });

  it('lets a quick reply rise like any other message', async () => {
    jest.useFakeTimers();
    const waiting = { messages: [...HOW_BAD, user(4, 'a lot')], busy: true };
    const view = await render(thread(chatWith(waiting)));
    await view.rerender(thread(chatWith({ messages: [...waiting.messages, assistant(5, 'Since when?')] })));

    expect(lastOf('Since when?')).toMatchObject({ unfold: false, instant: false });
  });

  it('does not bring in again what was said before, also when the page was open and loading first', async () => {
    const view = await render(thread(chatWith({ status: 'loading', messages: [], checkinId: null, kind: null, expected: 0 })));
    expect(screen.getByTestId('typing-dots')).toBeOnTheScreen();
    expect(screen.queryByTestId('composer-input')).toBeNull();

    await view.rerender(thread(chatWith({})));

    expect(screen.queryByTestId('typing-dots')).toBeNull();
    for (const { text } of HOW_BAD) expect(lastOf(text)).toMatchObject({ instant: true });
  });
});

describe('reporting a reply', () => {
  it('is at the end of a smart chat, so the notice at the top has the whole width', async () => {
    await render(thread(chatWith({ kind: 'ai', options: ['Yes', 'No'] })));
    expect(inside('chat-thread').getByRole('button', { name: 'Report a reply' })).toBeOnTheScreen();
    expect(inside('chat-pinned').queryByRole('button')).toBeNull();
  });
});

describe('a red result on the page', () => {
  it('is simply there: its card does not rise in, and the thread jumps to it', async () => {
    const view = await render(thread(chatWith({})));
    await contentGrew(); // the chat is open and in place, so other scrolling would be animated from here
    scrolls.scrollTo.mockClear();

    await view.rerender(thread(chatWith({ result: resultOf('red') })));
    await placeAt('chat-result', 500);

    expect(scrolls.scrollTo).toHaveBeenLastCalledWith({ y: 492, animated: false });
    expect(mockRises).not.toContain('finished-card');
  });

  it('is unlike the calmer ones, which come in gently', async () => {
    const view = await render(thread(chatWith({})));
    await contentGrew();
    await view.rerender(thread(chatWith({ result: resultOf('green') })));
    await placeAt('chat-result', 500);
    expect(scrolls.scrollTo).toHaveBeenLastCalledWith({ y: 492, animated: true });
    expect(mockRises).toContain('finished-card');
  });

  it('keeps Call 112 clear of the phone\'s own buttons', async () => {
    await render(thread(chatWith({ result: resultOf('red') })));
    type Node = { props: Record<string, unknown>; children: (Node | string)[] | null };
    const around = (node: Node): Node[] => [node, ...(node.children ?? []).flatMap((child) => (typeof child === 'string' ? [] : around(child)))];
    const bar = around(screen.getByTestId('emergency-bar') as unknown as Node);
    const kept = bar.filter(({ props }) => JSON.stringify(props.edges)?.includes('bottom'));
    expect(kept).toHaveLength(1);
    expect(JSON.stringify(kept[0].props.edges)).not.toContain('"bottom":"off"');
    expect(around(kept[0]).some(({ props }) => props.accessibilityLabel === 'Call 112')).toBe(true);
  });

  it('has no way to the full result until it is saved on the phone', async () => {
    const view = await render(thread(chatWith({ result: resultOf('red'), busy: true })));
    expect(screen.getByRole('button', { name: 'See the full result' })).toBeDisabled();

    await view.rerender(thread(chatWith({ result: resultOf('red'), unsaved: true })));
    expect(screen.queryByRole('button', { name: 'See the full result' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();

    await view.rerender(thread(chatWith({ result: resultOf('red') })));
    expect(screen.getByRole('button', { name: 'See the full result' })).toBeEnabled();
  });
});

describe('scrolling to what is new', () => {
  it.each([
    [false, true],
    [true, false],
  ])('with reduce motion %s is animated: %s', async (reduced, animated) => {
    mockReduced = reduced;
    await render(thread(chatWith({})));
    await contentGrew();
    scrolls.scrollToEnd.mockClear();
    await contentGrew();
    expect(scrolls.scrollToEnd).toHaveBeenLastCalledWith({ animated });
  });
});

describe('the note about voice typing', () => {
  const NOTE = /Voice typing uses Google's speech service/;
  const QUESTION = { options: SEVERITY };
  beforeEach(() => {
    resetRecognition();
    recognition.available = true;
  });
  afterEach(() => resetRecognition());

  async function speakFirst() {
    const first = jest.fn().mockResolvedValue(true);
    const view = await render(thread(chatWith(QUESTION), first));
    await placeAt('question-3', 500);
    await contentGrew();
    scrolls.scrollTo.mockClear();
    scrolls.scrollToEnd.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Speak' }));
    await screen.findByText(NOTE);
    return { view, first };
  }

  it('is brought into view once, and after that the question is again', async () => {
    await speakFirst();
    await contentGrew();
    expect(scrolls.scrollToEnd).toHaveBeenCalledTimes(1);

    scrolls.scrollToEnd.mockClear();
    await contentGrew();
    expect(scrolls.scrollToEnd).not.toHaveBeenCalled();
    expect(scrolls.scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: 492 }));
  });

  it('goes when an answer is tapped', async () => {
    await speakFirst();
    await fireEvent.press(screen.getByRole('button', { name: 'Moderate, resting more' }));
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('goes with its question, so the next one is brought to the top', async () => {
    const { view, first } = await speakFirst();
    const messages = [...HOW_BAD, user(4, 'a lot'), assistant(5, 'Worse?')];
    await view.rerender(thread(chatWith({ messages, options: ['Yes', 'No'] }), first));
    expect(screen.queryByText(NOTE)).toBeNull();

    scrolls.scrollToEnd.mockClear();
    await placeAt('question-5', 500);
    await contentGrew();
    expect(scrolls.scrollToEnd).not.toHaveBeenCalled();
    expect(scrolls.scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: 492 }));
  });

  it('is not on the page of a red result', async () => {
    const { view, first } = await speakFirst();
    await view.rerender(thread(chatWith({ result: resultOf('red') }), first));
    expect(screen.queryByText(NOTE)).toBeNull();
  });
});
