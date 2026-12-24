// "Remove animations" can be switched on while Sukoon is open. Reanimated only reads it at the
// start, so useReduceMotion listens to the phone as well.

import { AccessibilityInfo } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';

import { useReduceMotion } from '../../src/ui/useReduceMotion';

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion,
}));

describe('useReduceMotion', () => {
  it('starts from what the phone said when the app opened, then follows a change', async () => {
    const listen = jest.mocked(AccessibilityInfo.addEventListener);
    listen.mockClear();
    mockReducedMotion = true;
    const first = await renderHook(() => useReduceMotion());
    const second = await renderHook(() => useReduceMotion());
    expect(first.result.current).toBe(true);

    // One listener for the whole app, however many components ask.
    const calls = listen.mock.calls.filter(([name]) => (name as string) === 'reduceMotionChanged');
    expect(calls).toHaveLength(1);
    const changed = calls[0][1] as unknown as (reduced: boolean) => void;

    await act(async () => changed(false));
    expect(first.result.current).toBe(false);
    expect(second.result.current).toBe(false);

    await act(async () => changed(true));
    expect(first.result.current).toBe(true);
  });
});
