// Lets tests assert on animated styles (toHaveAnimatedStyle) with Reanimated's real runtime.
require('react-native-reanimated').setUpTests();

// How long findBy and waitFor look before giving up; one second is too short on a busy computer.
require('@testing-library/react-native').configure({ asyncUtilTimeout: 5_000 });

// Gestures: stand-ins for the native half, so tests can drive them with gesture-handler's own
// jest-utils (createGestureController with the gesture's testID).
require('react-native-gesture-handler/jestSetup');
// That setup leaves out one step of the native half, which cannot run under Jest and throws.
jest.mock('./node_modules/react-native-gesture-handler/src/handlers/gestures/installUIRuntimeBindings', () => ({
  installUIRuntimeBindings: () => undefined,
}));
jest.mock('./node_modules/react-native-gesture-handler/lib/module/handlers/gestures/installUIRuntimeBindings', () => ({
  installUIRuntimeBindings: () => undefined,
}));

// React Native's test preset says the phone's font size is 2 (200%), which would put every screen in
// its large-text layout. Tests start from an untouched phone; one about big text sets it itself.
{
  const { Dimensions } = require('react-native');
  const plain = (size) => ({ ...size, fontScale: 1 });
  Dimensions.set({ window: plain(Dimensions.get('window')), screen: plain(Dimensions.get('screen')) });
}

// Touch feedback is native.
jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  performAndroidHapticsAsync: jest.fn(async () => undefined),
  selectionAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
}));

// Keyboard tracking is native. The library's own mock does nothing when the keyboard opens, so its
// KeyboardAvoidingView is replaced by React Native's, which listens to the events tests can send
// (tests/ui/keyboardEvents.ts) and, like the real one, lets go of the height once it closes.
jest.mock('react-native-keyboard-controller', () => {
  const React = require('react');
  const { Keyboard, KeyboardAvoidingView } = require('react-native');
  function TestKeyboardAvoidingView({ behavior, automaticOffset, ...props }) {
    const [open, setOpen] = React.useState(false);
    React.useEffect(() => {
      const shown = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
      const hidden = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
      return () => {
        shown.remove();
        hidden.remove();
      };
    }, []);
    return React.createElement(KeyboardAvoidingView, { ...props, behavior: open ? behavior : undefined });
  }
  return {
    ...require('react-native-keyboard-controller/jest'),
    KeyboardAvoidingView: TestKeyboardAvoidingView,
    KeyboardProvider: ({ children }) => children,
  };
});

// The speech modules are native. Every test gets these stand-ins; tests about voice control them
// through tests/voice/fakeRecognition.ts, or replace expo-speech with their own mock.
jest.mock('expo-speech-recognition', () => require('./tests/voice/fakeRecognition').recognitionMock);
jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(async () => undefined),
  getAvailableVoicesAsync: jest.fn(async () => []),
}));
