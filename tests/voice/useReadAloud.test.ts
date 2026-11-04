// Which message is being read aloud, the speaker buttons' toggle, and reading new questions by
// themselves when the person has asked for it. The speech module is replaced.

import { AccessibilityInfo } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';

import type { ChatMessage } from '../../src/chat/useCareChat';
import { speak, stopSpeaking } from '../../src/voice/speech';
import { useReadAloud, type ReadAloudInput } from '../../src/voice/useReadAloud';

jest.mock('../../src/voice/speech', () => ({
  speak: jest.fn(async () => 'ok'),
  stopSpeaking: jest.fn(),
  voiceFor: (text: string) => (/[ऀ-ॿ]/.test(text) ? 'hi-IN' : 'en-IN'),
}));
const mockSpeak = jest.mocked(speak);
const mockStop = jest.mocked(stopSpeaking);

const sukoon = (key: number, text: string): ChatMessage => ({ key, role: 'assistant', text });
const person = (key: number, text: string): ChatMessage => ({ key, role: 'user', text });

function input(over: Partial<ReadAloudInput>): ReadAloudInput {
  return { messages: [], checkinId: 'c1', auto: false, onNoVoice: jest.fn(), ...over };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('the speaker button', () => {
  it('reads that message, shows it as being read, and clears when it ends', async () => {
    const message = sukoon(1, 'Kab se?');
    const { result } = await renderHook(() => useReadAloud(input({ messages: [message] })));

    await act(async () => result.current.toggle(message));

    expect(mockSpeak).toHaveBeenCalledWith('Kab se?', expect.any(Function), expect.any(Function));
    expect(result.current.speakingKey).toBe(1);

    const onDone = mockSpeak.mock.calls[0][1] as () => void;
    await act(async () => onDone());
    expect(result.current.speakingKey).toBeNull();
  });

  it('stops when pressed again', async () => {
    const message = sukoon(1, 'Kab se?');
    const { result } = await renderHook(() => useReadAloud(input({ messages: [message] })));
    await act(async () => result.current.toggle(message));

    await act(async () => result.current.toggle(message));

    expect(mockStop).toHaveBeenCalled();
    expect(result.current.speakingKey).toBeNull();
  });

  it('says when the phone has no voice for the language', async () => {
    mockSpeak.mockResolvedValueOnce('no-voice');
    const onNoVoice = jest.fn();
    const message = sukoon(1, 'कब से?');
    const { result } = await renderHook(() => useReadAloud(input({ messages: [message], onNoVoice })));

    await act(async () => result.current.toggle(message));

    expect(onNoVoice).toHaveBeenCalledWith('hi-IN');
    expect(result.current.speakingKey).toBeNull();
  });

  it('stops reading when the chat closes', async () => {
    const { unmount } = await renderHook(() => useReadAloud(input({})));
    await unmount();
    expect(mockStop).toHaveBeenCalled();
  });
});

describe('reading new questions by themselves', () => {
  it('reads the opening of a fresh chat, then each new Sukoon message once, never the person', async () => {
    const opening = sukoon(1, 'Kya hua?');
    const { rerender } = await renderHook((props: ReadAloudInput) => useReadAloud(props), {
      initialProps: input({ auto: true, messages: [opening] }),
    });
    expect(mockSpeak).toHaveBeenLastCalledWith('Kya hua?', expect.any(Function), expect.any(Function));

    await rerender(input({ auto: true, messages: [opening, person(2, 'bukhar')] }));
    await rerender(input({ auto: true, messages: [opening, person(2, 'bukhar'), sukoon(3, 'Kab se?')] }));
    await rerender(input({ auto: true, messages: [opening, person(2, 'bukhar'), sukoon(3, 'Kab se?')] }));

    expect(mockSpeak.mock.calls.map((call) => call[0])).toEqual(['Kya hua?', 'Kab se?']);
  });

  it('does not read a chat that is being carried on', async () => {
    await renderHook(() =>
      useReadAloud(input({ auto: true, messages: [sukoon(1, 'Kya hua?'), person(2, 'bukhar'), sukoon(3, 'Kab se?')] })),
    );
    expect(mockSpeak).not.toHaveBeenCalled();
  });

  it('reads the opening of the next check-in', async () => {
    const { rerender } = await renderHook((props: ReadAloudInput) => useReadAloud(props), {
      initialProps: input({ auto: true, checkinId: 'c1', messages: [sukoon(1, 'Kya hua?'), person(2, 'x'), sukoon(3, 'Done')] }),
    });
    await rerender(input({ auto: true, checkinId: 'c2', messages: [sukoon(4, 'Ab kya hua?')] }));

    expect(mockSpeak.mock.calls.map((call) => call[0])).toEqual(['Ab kya hua?']);
  });

  it('reads nothing by itself when the switch is off', async () => {
    await renderHook(() => useReadAloud(input({ auto: false, messages: [sukoon(1, 'Kya hua?')] })));
    expect(mockSpeak).not.toHaveBeenCalled();
  });

  it('leaves the talking to TalkBack when a screen reader is on', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    await renderHook(() => useReadAloud(input({ auto: true, messages: [sukoon(1, 'Kya hua?')] })));
    expect(mockSpeak).not.toHaveBeenCalled();
  });
});

describe('turning the speaker on', () => {
  it('reads the latest Sukoon message at once, not the person', async () => {
    const messages = [sukoon(1, 'Kya hua?'), person(2, 'bukhar'), sukoon(3, 'Kab se?'), person(4, 'kal se')];
    const { result } = await renderHook(() => useReadAloud(input({ messages })));

    await act(async () => result.current.readLatest());

    expect(mockSpeak).toHaveBeenCalledTimes(1);
    expect(mockSpeak).toHaveBeenCalledWith('Kab se?', expect.any(Function), expect.any(Function));
    expect(result.current.speakingKey).toBe(3);
  });

  it('reads nothing when Sukoon has said nothing yet', async () => {
    const { result } = await renderHook(() => useReadAloud(input({ messages: [] })));
    await act(async () => result.current.readLatest());
    expect(mockSpeak).not.toHaveBeenCalled();
  });

  it('leaves the talking to TalkBack when a screen reader is on', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    const { result } = await renderHook(() => useReadAloud(input({ messages: [sukoon(1, 'Kya hua?')] })));
    await act(async () => result.current.readLatest());
    expect(mockSpeak).not.toHaveBeenCalled();
  });
});
