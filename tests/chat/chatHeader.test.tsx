// The chat's top bar: the back button says "Back" in words, in the language of the chat.

import { fireEvent, render, screen } from '@testing-library/react-native';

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
