module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/tests'],
  // Reanimated 4's official Jest setup: its resolver skips the native-only entry points.
  resolver: 'react-native-reanimated/jest/resolver',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    // lucide-react-native resolves to an ES module under the "react-native" condition, which
    // Jest cannot load untransformed; its CommonJS build behaves the same.
    '^lucide-react-native$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
};
