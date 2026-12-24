// Voice typing in the composer. What is heard goes into the text box; nothing is ever sent until
// the person taps Send. The recogniser is the fake from tests/voice/fakeRecognition.ts.

import { createRef } from 'react';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native';

import { Composer, type ComposerHandle } from '../../src/chat/Composer';
import type { Lang } from '../../src/domain/types';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { useDictation } from '../../src/voice/dictation';
import { heard, emit, listenerCount, recognition, recognitionMock, resetRecognition } from '../voice/fakeRecognition';

function renderComposer(over: { lang?: Lang; onSend?: jest.Mock; onNotice?: jest.Mock; onVoiceStart?: jest.Mock } = {}) {
  const props = {
    lang: over.lang ?? ('Hinglish' as Lang),
    onSend: over.onSend ?? jest.fn(async () => true),
    onNotice: over.onNotice ?? jest.fn(),
    onVoiceStart: over.onVoiceStart ?? jest.fn(),
  };
  return {
    ...props,
    view: render(
      <ThemeProvider>
        <Composer lang={props.lang} onSend={props.onSend} onNotice={props.onNotice} onVoiceStart={props.onVoiceStart} />
      </ThemeProvider>,
    ),
  };
}

const input = () => screen.getByTestId('composer-input');
const START_VOICE = /^(Speak|बोलिए|Boliye)$/;
const STOP_VOICE = /^(Stop|बस|Bas)$/;
const mic = () => screen.getByRole('button', { name: START_VOICE });

beforeEach(() => {
  resetRecognition();
  recognition.available = true;
});

describe('Composer voice typing', () => {
  it('has no mic when the phone cannot turn speech into text', async () => {
    recognition.available = false;
    const { view } = renderComposer();
    await view;
    expect(screen.queryByRole('button', { name: START_VOICE })).toBeNull();
  });

  it('gives the text box a row of its own, with the mic and Send beneath it, so big text still fits', async () => {
    const { view } = renderComposer();
    await view;
    const buttons = screen.getByTestId('composer-buttons');
    expect(within(buttons).getByRole('button', { name: START_VOICE })).toBeOnTheScreen();
    expect(within(buttons).getByRole('button', { name: 'Bhejein' })).toBeOnTheScreen();
    expect(within(buttons).queryByTestId('composer-input')).toBeNull();
  });

  it.each([
    ['Hindi', 'hi-IN'],
    ['Hinglish', 'en-IN'],
    ['English', 'en-IN'],
  ] as const)('listens in %s as %s, with results as they come', async (lang, locale) => {
    const { view } = renderComposer({ lang });
    await view;
    await fireEvent.press(mic());

    expect(recognition.started).toEqual([expect.objectContaining({ lang: locale, interimResults: true, addsPunctuation: true })]);
  });

  it('fills the text box with what it hears, after anything already typed, and never sends by itself', async () => {
    const { view, onSend, onVoiceStart } = renderComposer();
    await view;
    await fireEvent.changeText(input(), 'Papa ko');
    await fireEvent.press(mic());
    expect(onVoiceStart).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: STOP_VOICE })).toBeOnTheScreen();

    await act(async () => heard('bukhar hai'));
    await act(async () => heard('bukhar hai kal se', true));
    await act(async () => emit('end'));

    expect(input().props.value).toBe('Papa ko bukhar hai kal se');
    expect(onSend).not.toHaveBeenCalled();
    expect(mic()).toBeOnTheScreen();
  });

  it('has its word on it, and says in words that it is listening and how to stop', async () => {
    const { view } = renderComposer({ lang: 'English' });
    await view;
    expect(within(mic()).getByText('Speak')).toBeOnTheScreen();
    expect(screen.queryByText('Listening… tap Stop when you finish.')).toBeNull();

    await fireEvent.press(mic());

    expect(within(screen.getByRole('button', { name: STOP_VOICE })).getByText('Stop')).toBeOnTheScreen();
    expect(screen.getByText('Listening… tap Stop when you finish.')).toBeOnTheScreen();
  });

  it('stops when the mic is pressed again', async () => {
    const { view } = renderComposer();
    await view;
    await fireEvent.press(mic());
    await fireEvent.press(screen.getByRole('button', { name: STOP_VOICE }));
    expect(recognition.stopped).toBe(1);
  });

  it('stops listening when the person types, and keeps what they typed', async () => {
    const { view } = renderComposer();
    await view;
    await fireEvent.press(mic());
    await act(async () => heard('bukhar'));

    await fireEvent.changeText(input(), 'bukhar nahi, khansi');
    await act(async () => heard('bukhar hai'));

    expect(recognition.aborted).toBe(1);
    expect(input().props.value).toBe('bukhar nahi, khansi');
  });

  it('says how to allow the microphone when it is refused, and does not listen', async () => {
    recognition.permission = false;
    const { view, onNotice } = renderComposer();
    await view;
    await fireEvent.press(mic());

    expect(onNotice).toHaveBeenCalledWith('denied');
    expect(recognition.started).toEqual([]);
  });

  it('goes quiet again after an error, keeping the words heard so far', async () => {
    const { view } = renderComposer();
    await view;
    await fireEvent.press(mic());
    await act(async () => heard('bukhar'));
    await act(async () => emit('error', { error: 'no-speech', message: '' }));
    await act(async () => emit('end'));

    expect(input().props.value).toBe('bukhar');
    expect(mic()).toBeOnTheScreen();
  });

  it('starts listening once for a quick double tap', async () => {
    const { result } = await renderHook(() => useDictation());
    let outcomes: string[] = [];
    await act(async () => {
      outcomes = await Promise.all([result.current.start('Hinglish', jest.fn()), result.current.start('Hinglish', jest.fn())]);
    });
    expect(outcomes.sort()).toEqual(['busy', 'ok']);
    expect(recognition.started).toHaveLength(1);
    expect(listenerCount('result')).toBe(1);
  });

  it('says so when listening fails, but not when the person simply said nothing', async () => {
    const { view, onNotice } = renderComposer();
    await view;
    await fireEvent.press(mic());
    await act(async () => emit('error', { error: 'no-speech', message: '' }));
    expect(onNotice).not.toHaveBeenCalled();

    await act(async () => emit('end'));
    await fireEvent.press(mic());
    await act(async () => emit('error', { error: 'network', message: 'offline' }));
    expect(onNotice).toHaveBeenCalledWith('failed');
  });

  it('lets go of the recogniser when it leaves the screen', async () => {
    const { view } = renderComposer();
    const { unmount } = await view;
    await fireEvent.press(mic());
    await unmount();
    expect(recognition.aborted).toBe(1);
    expect(listenerCount('result')).toBe(0);
  });
});

describe('Composer listening ring', () => {
  const ring = () => screen.queryByTestId('listening-ring', { includeHiddenElements: true });

  it('spreads rings from the mic only while it listens', async () => {
    const { view } = renderComposer();
    await view;
    expect(ring()).toBeNull();

    await fireEvent.press(mic());
    expect(ring()).not.toBeNull();

    await act(async () => emit('end'));
    expect(ring()).toBeNull();
  });
});

describe('Composer when the question is answered another way', () => {
  async function withHandle() {
    const ref = createRef<ComposerHandle>();
    const onListening = jest.fn();
    await render(
      <ThemeProvider>
        <Composer ref={ref} lang="English" onSend={jest.fn(async () => true)} onListening={onListening} />
      </ThemeProvider>,
    );
    return { onListening, stop: () => ref.current?.stopListening() };
  }

  it('closes the microphone, keeps the words heard so far, and takes no more', async () => {
    const { onListening, stop } = await withHandle();
    await fireEvent.press(mic());
    await act(async () => heard('fever'));
    expect(onListening).toHaveBeenLastCalledWith(true);

    await act(async () => stop());
    await act(async () => heard('fever since the next question'));

    expect(recognition.aborted).toBe(1);
    expect(input().props.value).toBe('fever');
    expect(mic()).toBeOnTheScreen();
    expect(onListening).toHaveBeenLastCalledWith(false);
  });

  it('also when it was only about to listen', async () => {
    const { stop } = await withHandle();
    await act(async () => {
      (mic().props.onClick as (event: unknown) => void)({ nativeEvent: {}, currentTarget: mic(), target: mic() });
      stop();
    });
    expect(mic()).toBeOnTheScreen();
    expect(recognition.aborted).toBe(1);
  });
});

describe('voice typing that is still starting', () => {
  it('does not open the microphone once the composer has gone', async () => {
    const hook = await renderHook(() => useDictation());
    // The answer to "may Sukoon use the microphone?" comes only after the composer has gone.
    let allow: () => void = () => undefined;
    jest
      .spyOn(recognitionMock.ExpoSpeechRecognitionModule, 'requestPermissionsAsync')
      .mockImplementationOnce(() => new Promise((resolve) => (allow = () => resolve({ granted: true, status: 'granted' }))));
    const started = hook.result.current.start('English', () => undefined);
    await hook.unmount();
    await act(async () => {
      allow();
      await started;
    });

    expect(recognition.started).toHaveLength(0);
    expect(listenerCount('result')).toBe(0);
  });
});
