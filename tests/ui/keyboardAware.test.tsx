// KeyboardAware keeps its content above the on-screen keyboard under Android edge-to-edge, where
// the window no longer shrinks for the keyboard. It follows the reference app (sukoon ab5d140,
// 1d425eb): React Native's KeyboardAvoidingView in "height" mode only while the keyboard is open,
// and let go entirely once it closes, so no stale gap is left where the keyboard was.
//
// The keyboard cannot be raised under Jest, so these tests do what the phone does: lay the view out,
// then send the keyboard's own show and hide events.

import { act, render, screen } from '@testing-library/react-native';
import { DeviceEventEmitter, Keyboard, StyleSheet, Text } from 'react-native';

import { KeyboardAware } from '../../src/ui/KeyboardAware';
import { keyboard, onAndroid } from './keyboardEvents';

async function renderAware() {
  await render(
    <KeyboardAware testID="aware">
      <Text>Send code</Text>
    </KeyboardAware>,
  );
  return screen.getByTestId('aware');
}

describe('KeyboardAware', () => {
  onAndroid();

  it('is a plain full-height view while the keyboard is closed', async () => {
    const view = await renderAware();
    await keyboard.layout(view, 800);
    expect(StyleSheet.flatten(view.props.style)).toMatchObject({ flex: 1 });
    // No keyboard mode at all: "padding" would add a paddingBottom, "height" a height.
    expect(StyleSheet.flatten(view.props.style).height).toBeUndefined();
    expect(StyleSheet.flatten(view.props.style).paddingBottom).toBeUndefined();
  });

  it('takes the keyboard off its height while the keyboard is open', async () => {
    const view = await renderAware();
    await keyboard.layout(view, 800);

    await keyboard.show(300, 800);

    expect(StyleSheet.flatten(screen.getByTestId('aware').props.style)).toMatchObject({ height: 500, flex: 0 });
    expect(screen.getByText('Send code')).toBeOnTheScreen();
  });

  it('lets go of the height entirely once the keyboard closes', async () => {
    const view = await renderAware();
    await keyboard.layout(view, 800);
    await keyboard.show(300, 800);

    await keyboard.hide();

    const style = StyleSheet.flatten(screen.getByTestId('aware').props.style);
    expect(style.height).toBeUndefined();
    expect(style.paddingBottom).toBeUndefined();
    expect(style).toMatchObject({ flex: 1 });
  });

  it('follows the keyboard again the next time it opens', async () => {
    const view = await renderAware();
    await keyboard.layout(view, 800);
    await keyboard.show(300, 800);
    await keyboard.hide();

    await keyboard.show(250, 800);

    expect(StyleSheet.flatten(screen.getByTestId('aware').props.style)).toMatchObject({ height: 550 });
  });

  it('stops listening when it goes away', async () => {
    const before = DeviceEventEmitter.listenerCount('keyboardDidShow');
    const { unmount } = await render(<KeyboardAware testID="aware">{null}</KeyboardAware>);
    expect(DeviceEventEmitter.listenerCount('keyboardDidShow')).toBeGreaterThan(before);
    await act(async () => unmount());
    expect(DeviceEventEmitter.listenerCount('keyboardDidShow')).toBe(before);
    expect(Keyboard).toBeDefined();
  });
});
