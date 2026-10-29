// How the editor moves between its steps: the steps slide sideways with the "arrive" spring, and
// the progress dots fill. Motion runs on Reanimated's real engine under fake timers, as in the
// kit tests, so "springs to the end state" and "snaps with reduce motion" are both checked for real.

import { Dimensions, Text as NativeText } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { StepDots } from '../../src/member/StepDots';
import { StepPager } from '../../src/member/StepPager';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion,
}));

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;

function translateXOf(element: unknown): number {
  return (animatedStyleOf(element).transform as { translateX: number }[])[0].translateX;
}

function opacityOf(element: unknown): number {
  return animatedStyleOf(element).opacity as number;
}

function scaleOf(element: unknown): number {
  return (animatedStyleOf(element).transform as { scale: number }[])[0].scale;
}

// Which style entries differ between two looks of the same element.
function changedKeys(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .sort();
}

// A copy of the style the element shows right now, animation included.
const styleOf = (element: unknown) => JSON.parse(JSON.stringify(animatedStyleOf(element))) as Record<string, unknown>;

const frameMs = 16;
const SETTLE_MS = tokens.motion.slow * 4;
const WIDTH = Dimensions.get('window').width;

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

function pager(step: number) {
  return (
    <ThemeProvider>
      <StepPager step={step}>
        <NativeText>First step</NativeText>
        <NativeText>Second step</NativeText>
      </StepPager>
    </ThemeProvider>
  );
}

describe('StepPager', () => {
  it('lays the steps side by side, one screen wide each, and rests on the first', async () => {
    await render(pager(0));

    expect(screen.getByText('First step')).toBeOnTheScreen();
    expect(screen.getByText('Second step', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(translateXOf(screen.getByTestId('step-pager-track'))).toBeCloseTo(0, 5);
    expect(screen.getByTestId('step-pager-track')).toHaveStyle({ width: WIDTH * 2 });
    expect(screen.getByTestId('step-panel-1', { includeHiddenElements: true })).toHaveStyle({ width: WIDTH });
  });

  it('slides sideways to the next step with the arrive spring, and comes to rest exactly on it', async () => {
    const view = await render(pager(0));
    await view.rerender(pager(1));
    await advance(tokens.motion.fast);

    // On its way: not at the start, not yet at the end.
    const midway = translateXOf(screen.getByTestId('step-pager-track'));
    expect(midway).toBeLessThan(0);
    expect(midway).toBeGreaterThan(-WIDTH);

    await advance(SETTLE_MS);
    expect(translateXOf(screen.getByTestId('step-pager-track'))).toBeCloseTo(-WIDTH, 0);
  });

  it('slides back the same way', async () => {
    const view = await render(pager(1));
    expect(translateXOf(screen.getByTestId('step-pager-track'))).toBe(-WIDTH);

    await view.rerender(pager(0));
    await advance(SETTLE_MS);

    expect(translateXOf(screen.getByTestId('step-pager-track'))).toBeCloseTo(0, 0);
  });

  it('moves by transform alone: its size and place never change', async () => {
    const view = await render(pager(0));
    const before = styleOf(screen.getByTestId('step-pager-track'));

    await view.rerender(pager(1));
    await advance(SETTLE_MS);
    const after = styleOf(screen.getByTestId('step-pager-track'));

    expect(changedKeys(before, after)).toEqual(['transform']);
    expect(Object.keys((after.transform as object[])[0])).toEqual(['translateX']);
  });

  it('snaps straight to the next step with reduce motion on', async () => {
    mockReducedMotion = true;
    const view = await render(pager(0));
    await view.rerender(pager(1));
    await advance(frameMs);

    expect(translateXOf(screen.getByTestId('step-pager-track'))).toBe(-WIDTH);
  });

  it('hides the step that is out of sight from screen readers and from touch', async () => {
    const view = await render(pager(0));
    const first = () => screen.getByTestId('step-panel-0', { includeHiddenElements: true });
    const second = () => screen.getByTestId('step-panel-1', { includeHiddenElements: true });

    expect(first().props.importantForAccessibility).toBe('auto');
    expect(second().props.importantForAccessibility).toBe('no-hide-descendants');
    expect(second().props.pointerEvents).toBe('none');
    expect(screen.queryByText('Second step')).not.toBeOnTheScreen();

    await view.rerender(pager(1));

    expect(first().props.importantForAccessibility).toBe('no-hide-descendants');
    expect(second().props.importantForAccessibility).toBe('auto');
    expect(screen.getByText('Second step')).toBeOnTheScreen();
    expect(screen.queryByText('First step')).not.toBeOnTheScreen();
  });
});

describe('StepDots', () => {
  const dots = (step: number) => (
    <ThemeProvider>
      <StepDots step={step} count={2} />
    </ThemeProvider>
  );
  const fill = (index: number) => screen.getByTestId(`step-dot-fill-${index}`, { includeHiddenElements: true });

  it('fills the dot of the step you are on, and of those before it', async () => {
    await render(dots(0));
    expect(opacityOf(fill(0))).toBe(1);
    expect(scaleOf(fill(0))).toBe(1);
    expect(opacityOf(fill(1))).toBe(0);
  });

  it('fills the next dot as the step changes, over a short fade', async () => {
    const view = await render(dots(0));
    await view.rerender(dots(1));
    await advance(tokens.motion.fast / 2);

    const partly = opacityOf(fill(1));
    expect(partly).toBeGreaterThan(0);
    expect(partly).toBeLessThan(1);
    expect(opacityOf(fill(0))).toBe(1);

    await advance(SETTLE_MS);
    expect(opacityOf(fill(1))).toBe(1);
    expect(scaleOf(fill(1))).toBe(1);
  });

  it('empties the dot again on the way back', async () => {
    const view = await render(dots(1));
    expect(opacityOf(fill(1))).toBe(1);

    await view.rerender(dots(0));
    await advance(SETTLE_MS);

    expect(opacityOf(fill(1))).toBe(0);
    expect(opacityOf(fill(0))).toBe(1);
  });

  it('animates opacity and scale only', async () => {
    const view = await render(dots(0));
    const before = styleOf(fill(1));

    await view.rerender(dots(1));
    await advance(SETTLE_MS);
    const after = styleOf(fill(1));

    expect(changedKeys(before, after)).toEqual(['opacity', 'transform']);
    expect(Object.keys((after.transform as object[])[0])).toEqual(['scale']);
  });

  it('snaps with reduce motion on', async () => {
    mockReducedMotion = true;
    const view = await render(dots(0));
    await view.rerender(dots(1));
    await advance(frameMs);

    expect(opacityOf(fill(1))).toBe(1);
    expect(scaleOf(fill(1))).toBe(1);
  });

  it('is left to the step caption: a screen reader does not read the dots', async () => {
    await render(dots(0));

    expect(screen.queryByTestId('step-dot-0')).not.toBeOnTheScreen();
    expect(screen.getByTestId('step-dot-0', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});
