module.exports = {
  preset: 'jest-expo',
  // The screen tests run the real app and take seconds each on a busy computer.
  testTimeout: 30_000,
  roots: ['<rootDir>/tests'],
  // Reanimated 4's official Jest setup: its resolver skips the native-only entry points.
  resolver: 'react-native-reanimated/jest/resolver',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  // jest-expo's own list, plus @noble (the backup's crypto), which ships only as ES modules.
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|@sentry/react-native|native-base|standard-navigation|@noble))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
  moduleNameMapper: {
    // lucide-react-native resolves to an ES module under the "react-native" condition, which
    // Jest cannot load untransformed; its CommonJS build behaves the same.
    '^lucide-react-native$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
};
