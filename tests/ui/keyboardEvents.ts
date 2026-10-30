// Test helper: lay a view out and raise or lower the on-screen keyboard the way the phone reports
// it, through the same events React Native's Keyboard module listens to.

import { act, fireEvent } from '@testing-library/react-native';
import { DeviceEventEmitter, Platform } from 'react-native';

/**
 * Run the tests in this describe block as Android, the only platform Sukoon ships on. Jest runs as
 * iOS, where React Native's keyboard view listens to different events. Call it before rendering.
 */
export function onAndroid() {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
}

/**
 * Let the keyboard view's own async height work finish. It waits only on promises, so a few
 * microtask turns are enough, with real or fake timers.
 */
const settle = () =>
  act(async () => {
    for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
  });

export const keyboard = {
  /** Report the view's layout: full width, `height` tall, at the top of the window. */
  async layout(view: Parameters<typeof fireEvent>[0], height: number) {
    await act(async () => {
      fireEvent(view, 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 400, height } },
        persist: () => undefined,
      });
    });
    await settle();
  },

  /** The keyboard opens, `height` tall, on a window `windowHeight` tall. */
  async show(height: number, windowHeight: number) {
    await act(async () => {
      DeviceEventEmitter.emit('keyboardDidShow', {
        endCoordinates: { screenX: 0, screenY: windowHeight - height, width: 400, height },
        startCoordinates: { screenX: 0, screenY: windowHeight, width: 400, height: 0 },
        duration: 0,
        easing: 'keyboard',
        isEventFromThisApp: true,
      });
    });
    await settle();
  },

  /** The keyboard closes, for example with the phone's back button. */
  async hide() {
    await act(async () => {
      DeviceEventEmitter.emit('keyboardDidHide', null);
    });
    await settle();
  },
};
