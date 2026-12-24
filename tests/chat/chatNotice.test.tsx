// The plain line under the chat when something went wrong, and the daily limit's way on.

import { fireEvent, render, screen } from '@testing-library/react-native';

import { aiCarryOn, aiResting } from '../../src/ai/aiCopy';
import { ChatNotice } from '../../src/chat/ChatNotice';
import { ThemeProvider } from '../../src/theme/ThemeProvider';

const AI_CARRY_ON = aiCarryOn('English');
const AI_RESTING = aiResting('English');

function notice(props: Partial<React.ComponentProps<typeof ChatNotice>>) {
  return (
    <ThemeProvider>
      <ChatNotice error="reply" lang="English" busy={false} onRetry={jest.fn()} onCarryOn={jest.fn()} canCarryOn={false} {...props} />
    </ThemeProvider>
  );
}

describe('ChatNotice', () => {
  it('offers to try again when the reply failed', async () => {
    const onRetry = jest.fn();
    await render(notice({ error: 'reply', onRetry }));
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('says the smart chat is resting and offers the practice chat at the daily limit', async () => {
    const onCarryOn = jest.fn();
    const onRetry = jest.fn();
    await render(notice({ error: 'limit', onCarryOn, onRetry }));

    expect(screen.getByText(AI_RESTING)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: AI_CARRY_ON }));
    expect(onCarryOn).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('says an answer was not changed, and never to send it again, when it could not be taken back', async () => {
    await render(notice({ error: 'undo' }));
    expect(screen.getByText('Your answer was not changed. Please try again.')).toBeOnTheScreen();
    expect(screen.queryByText(/send it again/)).toBeNull();
  });

  it('uses the agreed words', () => {
    expect(AI_RESTING).toBe('Smart chat is resting until tomorrow. You can carry on with the practice chat.');
    expect(AI_CARRY_ON).toBe('Carry on with practice chat');
  });
});
