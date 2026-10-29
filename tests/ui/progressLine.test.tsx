// The quiet progress line under the traffic light: one segment per question, each filling when
// its question is answered. Motion runs on Reanimated's real engine under fake timers.

import { StyleSheet } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { ProgressLine } from '../../src/ui/ProgressLine';

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion,
}));

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;
const fillOf = (index: number) =>
  (animatedStyleOf(screen.getByTestId(`progress-fill-${index}`)).transform as { scaleX: number }[])[0].scaleX;

const frameMs = 16;
const SETTLE_MS = tokens.motion.slow * 4;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

async function renderLine(answered: number, expected: number, label?: string) {
  const ui = (a: number, e: number) => (
    <ThemeProvider>
      <ProgressLine answered={a} expected={e} label={label} />
    </ThemeProvider>
  );
  const view = await render(ui(answered, expected));
  return { ...view, update: (a: number, e = expected) => view.rerender(ui(a, e)) };
}

beforeEach(() => {
  mockReducedMotion = false;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('ProgressLine', () => {
  it('has one segment for each question to come', async () => {
    await renderLine(0, 8);

    expect(screen.getAllByTestId(/^progress-segment-/)).toHaveLength(8);
  });

  it('fills one segment per answered question, and no more', async () => {
    await renderLine(3, 8);
    await advance(SETTLE_MS);

    expect([0, 1, 2, 3, 4, 5, 6, 7].map(fillOf)).toEqual([1, 1, 1, 0, 0, 0, 0, 0]);
  });

  it('shows what was answered already as full, with no animation to watch', async () => {
    await renderLine(3, 8);

    expect([0, 1, 2, 3].map(fillOf)).toEqual([1, 1, 1, 0]);
  });

  it('fills the next segment when another question is answered', async () => {
    const { update } = await renderLine(1, 4);
    await advance(SETTLE_MS);
    expect(fillOf(1)).toBe(0);

    await update(2);
    await advance(tokens.motion.fast);
    expect(fillOf(1)).toBeGreaterThan(0);
    expect(fillOf(1)).toBeLessThan(1);

    await advance(SETTLE_MS);
    expect(fillOf(1)).toBe(1);
    expect(fillOf(2)).toBe(0);
  });

  it('empties again for the next check-in', async () => {
    const { update } = await renderLine(3, 4);
    await advance(SETTLE_MS);

    await update(0);
    await advance(SETTLE_MS);

    expect([0, 1, 2, 3].map(fillOf)).toEqual([0, 0, 0, 0]);
  });

  it('fills at once with reduce motion on', async () => {
    mockReducedMotion = true;
    const { update } = await renderLine(0, 4);

    await update(2);
    await advance(frameMs);

    expect([0, 1, 2].map(fillOf)).toEqual([1, 1, 0]);
  });

  it('never fills more segments than there are', async () => {
    await renderLine(12, 8);
    await advance(SETTLE_MS);

    expect(screen.getAllByTestId(/^progress-segment-/)).toHaveLength(8);
    expect([0, 7].map(fillOf)).toEqual([1, 1]);
  });

  it('draws nothing before the engine has said how many questions there are', async () => {
    await renderLine(0, 0);

    expect(screen.queryAllByTestId(/^progress-segment-/)).toHaveLength(0);
  });

  it('changes only transform while it fills', async () => {
    const { update } = await renderLine(0, 4);
    const fill = () => ({ ...animatedStyleOf(screen.getByTestId('progress-fill-0')) });
    const before = fill();

    await update(1);
    const seen: Record<string, unknown>[] = [];
    for (let elapsed = 0; elapsed < SETTLE_MS; elapsed += frameMs * 4) {
      await advance(frameMs * 4);
      seen.push(fill());
    }

    const changed = new Set<string>();
    for (const style of seen) {
      for (const key of Object.keys(style)) {
        if (JSON.stringify(style[key]) !== JSON.stringify(before[key])) changed.add(key);
      }
    }
    expect([...changed]).toEqual(['transform']);
  });

  it('says how far along it is, in words', async () => {
    await renderLine(3, 8);

    expect(screen.getByLabelText('3 of 8 questions answered')).toBeOnTheScreen();
  });

  it('says it in the words it is given', async () => {
    await renderLine(3, 8, '8 mein se 3 sawaal ho gaye');

    expect(screen.getByLabelText('8 mein se 3 sawaal ho gaye')).toBeOnTheScreen();
  });

  it('fills from the left edge', async () => {
    await renderLine(1, 2);

    expect(StyleSheet.flatten(screen.getByTestId('progress-fill-0').props.style).transformOrigin).toBe('left');
  });
});
