// The composer: a big text field and a Send button with its own word on it. Whatever the person
// typed is never lost: it is cleared only once the words were really sent.

import { StyleSheet } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { Composer } from '../../src/chat/Composer';
import type { Lang } from '../../src/domain/types';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';

function renderComposer(onSend: (text: string) => Promise<boolean>, lang: Lang = 'English') {
  return render(
    <ThemeProvider>
      <Composer lang={lang} onSend={onSend} />
    </ThemeProvider>,
  );
}

const input = () => screen.getByTestId('composer-input');
const sendButton = () => screen.getByRole('button', { name: 'Send' });

describe('Composer', () => {
  it.each([
    ['English', 'Tell us in your own words…'],
    ['Hinglish', 'Apne shabdon mein batayein…'],
    ['Hindi', 'अपने शब्दों में बताएँ…'],
  ] as const)('asks in %s: "%s"', async (lang, placeholder) => {
    await renderComposer(jest.fn(), lang);

    expect(screen.getByPlaceholderText(placeholder)).toBeOnTheScreen();
    expect(screen.getByLabelText(placeholder)).toBeOnTheScreen();
  });

  it('has a Send button with the word on it, as well as the icon', async () => {
    await renderComposer(jest.fn());

    expect(within(sendButton()).getByText('Send')).toBeOnTheScreen();
  });

  it('has a field at least 48 dp tall', async () => {
    await renderComposer(jest.fn());

    expect(StyleSheet.flatten(input().props.style).minHeight).toBeGreaterThanOrEqual(tokens.touch);
  });

  it('sends what was typed, trimmed, and clears the field', async () => {
    const onSend = jest.fn().mockResolvedValue(true);
    await renderComposer(onSend);

    await fireEvent.changeText(input(), '  stomach ache  ');
    await fireEvent.press(sendButton());

    expect(onSend).toHaveBeenCalledWith('stomach ache');
    expect(input().props.value).toBe('');
  });

  it('puts the words back when they were not sent', async () => {
    const onSend = jest.fn().mockResolvedValue(false);
    await renderComposer(onSend);

    await fireEvent.changeText(input(), 'stomach ache');
    await fireEvent.press(sendButton());

    expect(onSend).toHaveBeenCalledTimes(1);
    expect(input().props.value).toBe('stomach ache');
  });

  it('does not overwrite words typed while it was sending', async () => {
    let finish: (sent: boolean) => void = () => undefined;
    const onSend = jest.fn(() => new Promise<boolean>((resolve) => (finish = resolve)));
    await renderComposer(onSend);
    await fireEvent.changeText(input(), 'stomach ache');
    await fireEvent.press(sendButton());

    await fireEvent.changeText(input(), 'and a headache');
    finish(false);
    await screen.findByDisplayValue('and a headache');

    expect(input().props.value).toBe('and a headache');
  });

  it('has nothing to send while the field is empty or only spaces', async () => {
    const onSend = jest.fn().mockResolvedValue(true);
    await renderComposer(onSend);

    await fireEvent.press(sendButton());
    await fireEvent.changeText(input(), '   ');
    await fireEvent.press(sendButton());

    expect(onSend).not.toHaveBeenCalled();
    expect(sendButton().props.accessibilityState.disabled).toBe(true);
  });

  // Whether words can be taken is for the chat to say, never for this box: they may be an emergency.
  it('can send again as soon as the last words were taken', async () => {
    const onSend = jest.fn().mockResolvedValue(true);
    await renderComposer(onSend);

    for (const words of ['stomach ache', 'he cannot breathe']) {
      await fireEvent.changeText(input(), words);
      expect(sendButton().props.accessibilityState.disabled).toBeFalsy();
      await fireEvent.press(sendButton());
    }

    expect(onSend.mock.calls).toEqual([['stomach ache'], ['he cannot breathe']]);
  });
});
