// Lets tests assert on animated styles (toHaveAnimatedStyle) with Reanimated's real runtime.
require('react-native-reanimated').setUpTests();

// How long findBy and waitFor look before giving up; one second is too short on a busy computer.
require('@testing-library/react-native').configure({ asyncUtilTimeout: 5_000 });

// The speech modules are native. Every test gets these stand-ins; tests about voice control them
// through tests/voice/fakeRecognition.ts, or replace expo-speech with their own mock.
jest.mock('expo-speech-recognition', () => require('./tests/voice/fakeRecognition').recognitionMock);
jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(async () => undefined),
  getAvailableVoicesAsync: jest.fn(async () => []),
}));
