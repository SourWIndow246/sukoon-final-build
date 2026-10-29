// Rise: wraps a block of a screen so it rises and fades in after the block before it. The motion
// itself is useRiseIn's (tested with the tiles); this checks the wrapper wires it to its children.

import { Text as NativeText } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { tokens } from '../../src/theme/tokens';
import { Rise } from '../../src/ui/Rise';

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion,
}));

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;

const opacityOf = (element: unknown) => animatedStyleOf(element).opacity as number;
const translateYOf = (element: unknown) =>
  (animatedStyleOf(element).transform as { translateY: number }[])[0].translateY;

const frameMs = 16;
const SETTLE_MS = tokens.motion.slow * 4;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  mockReducedMotion = false;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Rise', () => {
  it('shows what it wraps', async () => {
    await render(
      <Rise index={0}>
        <NativeText>Inside</NativeText>
      </Rise>,
    );

    expect(screen.getByText('Inside')).toBeOnTheScreen();
  });

  it('starts hidden and 16 dp low, then rises into place', async () => {
    await render(<Rise index={0} testID="block" />);
    const block = screen.getByTestId('block');
    expect(opacityOf(block)).toBe(0);
    expect(translateYOf(block)).toBe(tokens.space[3]);

    await advance(SETTLE_MS);

    expect(opacityOf(block)).toBeCloseTo(1, 2);
    expect(translateYOf(block)).toBeCloseTo(0, 1);
  });

  it('starts a later block after an earlier one', async () => {
    await render(
      <>
        <Rise index={0} testID="first" />
        <Rise index={2} testID="third" />
      </>,
    );
    const [first, third] = [screen.getByTestId('first'), screen.getByTestId('third')];

    await advance(tokens.motion.stagger + frameMs);
    expect(opacityOf(first)).toBeGreaterThan(0);
    expect(opacityOf(third)).toBe(0);

    await advance(SETTLE_MS);
    expect(opacityOf(third)).toBeCloseTo(1, 2);
  });

  it('holds the whole entrance back by afterMs, on top of its place in the group', async () => {
    const afterMs = tokens.motion.meter;
    await render(
      <>
        <Rise index={0} afterMs={afterMs} testID="first" />
        <Rise index={1} afterMs={afterMs} testID="second" />
        <Rise index={0} testID="unheld" />
      </>,
    );
    const [first, second, unheld] = ['first', 'second', 'unheld'].map((id) => screen.getByTestId(id));

    // Nothing held back has moved, while a block with no hold is already on its way.
    await advance(afterMs - frameMs);
    expect(opacityOf(first)).toBe(0);
    expect(opacityOf(second)).toBe(0);
    expect(opacityOf(unheld)).toBeGreaterThan(0);

    // Then the first starts, and the second a stagger later.
    await advance(frameMs * 2);
    expect(opacityOf(first)).toBeGreaterThan(0);
    expect(opacityOf(second)).toBe(0);
    await advance(tokens.motion.stagger);
    expect(opacityOf(second)).toBeGreaterThan(0);

    await advance(SETTLE_MS);
    expect(opacityOf(first)).toBeCloseTo(1, 2);
    expect(opacityOf(second)).toBeCloseTo(1, 2);
  });

  it('ignores afterMs with reduce motion on', async () => {
    mockReducedMotion = true;
    await render(<Rise index={2} afterMs={tokens.motion.meter} testID="block" />);

    await advance(frameMs);

    expect(opacityOf(screen.getByTestId('block'))).toBe(1);
  });

  it('is in place at once with reduce motion on', async () => {
    mockReducedMotion = true;
    await render(<Rise index={3} testID="block" />);
    const block = screen.getByTestId('block');

    await advance(frameMs);

    expect(opacityOf(block)).toBe(1);
    expect(translateYOf(block)).toBe(0);
  });
});
