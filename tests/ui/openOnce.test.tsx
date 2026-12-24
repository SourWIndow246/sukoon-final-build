// A shaky double tap must open one screen, and a double tap on Back must leave one.

import { Text, Pressable } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { OPEN_ONCE_MS, useOpenOnce } from '../../src/ui/useOpenOnce';

let opened = 0;
let left = 0;

function First() {
  const router = useRouter();
  const once = useOpenOnce();
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Open" onPress={() => once(() => { opened += 1; router.push('/second'); })}>
        <Text>Open</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Nowhere" onPress={() => once(() => { opened += 1; })}>
        <Text>Nowhere</Text>
      </Pressable>
    </>
  );
}
function Second() {
  const router = useRouter();
  const once = useOpenOnce();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Leave" onPress={() => once(() => { left += 1; router.back(); })}>
      <Text>Leave</Text>
    </Pressable>
  );
}

const start = () => renderRouter({ _layout: () => <Stack />, index: First, second: Second }, { initialUrl: '/' });

/** Two presses before the screen has drawn again. */
async function twice(name: string) {
  const button = await screen.findByRole('button', { name });
  const click = button.props.onClick as (event: unknown) => void;
  const event = { currentTarget: button, target: button, nativeEvent: {} };
  await act(async () => {
    click(event);
    click(event);
  });
}

beforeEach(() => {
  opened = 0;
  left = 0;
});

describe('useOpenOnce', () => {
  it('opens a screen once for a double tap, and leaves it once, straight after', async () => {
    await start();
    await twice('Open');
    expect(opened).toBe(1);
    expect(screen).toHavePathname('/second');

    await twice('Leave');
    expect(left).toBe(1);
    expect(screen).toHavePathname('/');
  });

  it('does not stay dead when the first tap went nowhere', async () => {
    await start();
    await twice('Nowhere');
    expect(opened).toBe(1);

    await act(async () => {
      jest.advanceTimersByTime(OPEN_ONCE_MS);
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Nowhere' }));
    expect(opened).toBe(2);
  });
});
