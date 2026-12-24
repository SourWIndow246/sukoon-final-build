// The chat's top bar: the back button says "Back" in words, in the language of the chat.

import { Dimensions } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ChatHeader } from '../../src/chat/ChatHeader';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { member } from '../db/fixtures';

const papa = member({ id: 'papa', name: 'Papa', age: 62, face: 2, relation: 'Father' });

async function renderHeader(lang?: 'English' | 'Hindi' | 'Hinglish') {
  const onBack = jest.fn();
  await render(
    <ThemeProvider>
      <ChatHeader member={papa} lang={lang} onBack={onBack} />
    </ThemeProvider>,
  );
  return onBack;
}

describe('ChatHeader back button', () => {
  it('says Back when no language is given', async () => {
    await renderHeader();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it.each([
    ['English', 'Back'],
    ['Hindi', 'वापस'],
    ['Hinglish', 'Wapas'],
  ] as const)('in %s says %s and goes back', async (lang, label) => {
    const onBack = await renderHeader(lang);
    await fireEvent.press(screen.getByRole('button', { name: label }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('still shows who the chat is about', async () => {
    await renderHeader('Hindi');
    expect(screen.getByText('Papa')).toBeOnTheScreen();
  });
});

describe('ChatHeader with large text', () => {
  const before = Dimensions.get('window');
  afterEach(() => act(async () => Dimensions.set({ window: before })));

  it('gives the room to the name: Back is its arrow, still "Back" to a screen reader', async () => {
    await act(async () => Dimensions.set({ window: { ...before, width: 412, fontScale: 1 } }));
    await renderHeader('English');
    expect(screen.getByText('Back')).toBeOnTheScreen();
    expect(screen.getByText('Father, 62')).toBeOnTheScreen();

    await act(async () => Dimensions.set({ window: { ...before, width: 412, fontScale: Math.fround(1.3) } }));

    expect(screen.queryByText('Back')).toBeNull();
    expect(screen.queryByText('Father, 62')).toBeNull();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
    expect(screen.getByText('Papa')).toBeOnTheScreen();
  });
});
