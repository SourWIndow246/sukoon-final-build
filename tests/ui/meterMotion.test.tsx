// The result meter: a half-circle dial in three coloured zones, with a needle that sweeps from the
// green edge to the chosen zone. Motion runs on Reanimated's real engine under fake timers, as in
// the traffic-light tests, so "sweeps over 1.2 seconds" and "snaps with reduce motion" are both
// checked for real.

import { StyleSheet, processColor } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import type { Light } from '../../src/domain/types';
import { ThemeProvider, type ThemeMode } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { Meter, needleAngle } from '../../src/ui/Meter';

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion,
}));

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;
/** The needle's turn in degrees, read from its `rotate` transform. */
const turnOf = (element: unknown) => {
  const transform = animatedStyleOf(element).transform as { rotate: string }[];
  return Number.parseFloat(transform[0].rotate);
};

const frameMs = 16;
const SWEEP_MS = tokens.motion.meter;
const LIGHTS: Light[] = ['green', 'yellow', 'red'];

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

function renderMeter(light: Light, mode: ThemeMode = 'dark', delayMs?: number) {
  return render(
    <ThemeProvider initialMode={mode}>
      <Meter light={light} delayMs={delayMs} />
    </ThemeProvider>,
  );
}

const needle = () => screen.getByTestId('meter-needle');

beforeEach(() => {
  mockReducedMotion = false;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Meter dial', () => {
  it.each(['dark', 'light'] as const)('draws three zones in the green, yellow and red of the %s theme', async (mode) => {
    await renderMeter('red', mode);

    for (const light of LIGHTS) {
      // react-native-svg hands the colour to the native side already turned into a number.
      expect(screen.getByTestId(`meter-zone-${light}`).props.stroke).toEqual({
        type: 0,
        payload: processColor(tokens.color[mode][light]),
      });
    }
  });

  it('names the three zones in words, left to right, with no numbers on it', async () => {
    await renderMeter('yellow');

    expect(screen.getByText('Home care')).toBeOnTheScreen();
    expect(screen.getByText('Observe')).toBeOnTheScreen();
    expect(screen.getByText('Hospital')).toBeOnTheScreen();
    // Those three are every piece of text on the meter, and none of it is a number.
    const words = screen.getAllByText(/\S/).map((node) => node.props.children as string);
    expect(words).toEqual(['Home care', 'Observe', 'Hospital']);
    for (const word of words) expect(word).not.toMatch(/\d/);
  });

  it.each([
    ['green', 'Meter: no danger sign in your answers. keep watching.'],
    ['yellow', 'Meter: watch closely'],
    ['red', 'Meter: go to hospital now'],
  ] as const)('reads as one thing to a screen reader for %s', async (light, spoken) => {
    await renderMeter(light);

    expect(screen.getByLabelText(spoken)).toBeOnTheScreen();
    expect(screen.getByTestId('meter').props.accessible).toBe(true);
  });

  it('does not announce itself again: the traffic light already says the light changed', async () => {
    await renderMeter('red');

    expect(screen.getByTestId('meter').props.accessibilityLiveRegion).toBeUndefined();
  });

  it('makes the chosen zone the bold word under the dial', async () => {
    await renderMeter('red');

    const weight = (word: string) => StyleSheet.flatten(screen.getByText(word).props.style).fontFamily;
    expect(weight('Hospital')).toBe(tokens.type.family.bold);
    expect(weight('Observe')).toBe(tokens.type.family.regular);
    expect(weight('Home care')).toBe(tokens.type.family.regular);
  });
});

describe('Meter needle', () => {
  it('starts at the green edge, at rest, before it sweeps', async () => {
    await renderMeter('red');

    expect(turnOf(needle())).toBe(0);
  });

  it.each(LIGHTS)('sweeps over the meter time to rest on the %s zone', async (light) => {
    await renderMeter(light);

    await advance(SWEEP_MS + frameMs * 2);

    expect(turnOf(needle())).toBeCloseTo(needleAngle(light), 1);
  });

  it('is still moving halfway through, and eases rather than jumping', async () => {
    await renderMeter('red');

    await advance(SWEEP_MS / 2);
    const half = turnOf(needle());
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(needleAngle('red'));

    await advance(SWEEP_MS / 4);
    const later = turnOf(needle());
    expect(later).toBeGreaterThan(half);
    expect(later).toBeLessThan(needleAngle('red'));
  });

  it('never overshoots its zone', async () => {
    await renderMeter('red');
    const target = needleAngle('red');

    for (let elapsed = 0; elapsed < SWEEP_MS * 2; elapsed += frameMs) {
      await advance(frameMs);
      expect(turnOf(needle())).toBeLessThanOrEqual(target + 0.001);
    }
  });

  it('waits for the delay it is given before it starts to move', async () => {
    const delayMs = tokens.motion.slow;
    await renderMeter('red', 'dark', delayMs);

    await advance(delayMs - frameMs);
    expect(turnOf(needle())).toBe(0);

    await advance(frameMs * 6);
    expect(turnOf(needle())).toBeGreaterThan(0);

    await advance(SWEEP_MS);
    expect(turnOf(needle())).toBeCloseTo(needleAngle('red'), 1);
  });

  it('snaps straight to its zone under reduce motion', async () => {
    mockReducedMotion = true;
    await renderMeter('red', 'dark', tokens.motion.slow);

    await advance(frameMs);

    expect(turnOf(needle())).toBe(needleAngle('red'));
  });

  it('changes only its transform while it sweeps', async () => {
    await renderMeter('red');
    const before = { ...animatedStyleOf(needle()) };
    const changed = new Set<string>();

    for (let elapsed = 0; elapsed < SWEEP_MS + frameMs * 4; elapsed += frameMs * 4) {
      await advance(frameMs * 4);
      const now = animatedStyleOf(needle());
      for (const key of Object.keys(now)) {
        if (JSON.stringify(now[key]) !== JSON.stringify(before[key])) changed.add(key);
      }
    }

    expect([...changed]).toEqual(['transform']);
  });
});
