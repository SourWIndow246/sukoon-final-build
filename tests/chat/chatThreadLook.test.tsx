// What the thread shows, and where: the parts that must never be covered or scrolled away, the answer that
// stays lit, the dots that become the reply, and the layout for large text. Drawn from ready-made chat states.

import { Dimensions, Linking } from 'react-native';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { performAndroidHapticsAsync } from 'expo-haptics';

import { ChatThread } from '../../src/chat/ChatThread';
import type { CareChat, ChatMessage } from '../../src/chat/useCareChat';
import type { Light } from '../../src/domain/types';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { keyboard } from '../ui/keyboardEvents';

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

beforeEach(() => {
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
  it('stays lit with a tick until it is in the thread, and the others cannot be tapped', async () => {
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
    expect(screen.queryByTestId('answer-buttons')).toBeNull();
    await act(async () => saved(true));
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
