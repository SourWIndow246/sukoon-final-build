// The traffic-light box pinned at the top of the care chat: three lamps in a housing that stay
// dim until the chat ends, then the chosen lamp glows (red and yellow pulse twice, green once).
// Motion runs on Reanimated's real engine under fake timers, as in the kit tests.

import { StyleSheet } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { blendHex, contrastRatio } from '../../src/domain/contrast';
import type { Light } from '../../src/domain/types';
import { ThemeProvider, type ThemeMode } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { TrafficLight } from '../../src/ui/TrafficLight';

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
const scaleOf = (element: unknown) => (animatedStyleOf(element).transform as { scale: number }[])[0].scale;

const frameMs = 16;
const SETTLE_MS = tokens.motion.slow * 6;
const DIM = tokens.opacity.tint;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

const lamp = (light: Light) => screen.getByTestId(`lamp-${light}`);
const LIGHTS: Light[] = ['green', 'yellow', 'red'];

type Props = { light?: Light; label?: string; sub?: string };

const STILL_LISTENING = 'Still listening…';
const WAITING_SUB = 'The light turns on once Sukoon is sure';

async function renderLight(first: Props = {}, mode: ThemeMode = 'dark') {
  const ui = (props: Props) => (
    <ThemeProvider initialMode={mode}>
      <TrafficLight
        light={props.light}
        label={props.label ?? STILL_LISTENING}
        sub={props.sub ?? WAITING_SUB}
      />
    </ThemeProvider>
  );
  const view = await render(ui(first));
  return { ...view, update: (next: Props) => view.rerender(ui(next)) };
}

/** How many times the lamp swells past its resting size while the clock runs on. */
async function countPulses(element: unknown, forMs = SETTLE_MS): Promise<number> {
  const threshold = 1.05;
  let pulses = 0;
  let above = scaleOf(element) > threshold;
  for (let elapsed = 0; elapsed < forMs; elapsed += frameMs) {
    await advance(frameMs);
    const now = scaleOf(element) > threshold;
    if (now && !above) pulses += 1;
    above = now;
  }
  return pulses;
}

beforeEach(() => {
  mockReducedMotion = false;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('TrafficLight before a result', () => {
  it('has three lamps, and says it is still listening', async () => {
    await renderLight();

    expect(screen.getAllByTestId(/^lamp-/)).toHaveLength(3);
    expect(screen.getByLabelText('Traffic light: still listening')).toBeOnTheScreen();
    expect(screen.getByText(STILL_LISTENING)).toBeOnTheScreen();
    expect(screen.getByText(WAITING_SUB)).toBeOnTheScreen();
  });

  it('keeps every lamp dim, and still', async () => {
    await renderLight();
    await advance(SETTLE_MS);

    for (const light of LIGHTS) {
      expect(opacityOf(lamp(light))).toBeCloseTo(DIM, 5);
      expect(scaleOf(lamp(light))).toBe(1);
    }
  });

  it('shows the three lamps in the lamp colours of the theme', async () => {
    await renderLight({}, 'light');

    for (const light of LIGHTS) {
      expect(StyleSheet.flatten(lamp(light).props.style).backgroundColor).toBe(tokens.color.light[light]);
    }
  });
});

describe('TrafficLight with a result', () => {
  it.each([
    ['red', 'Go to hospital now', 'Traffic light: red, go to hospital now'],
    ['yellow', 'Watch closely', 'Traffic light: yellow, watch closely'],
    ['green', 'No danger sign in your answers. Keep watching.', 'Traffic light: green, no danger sign in your answers. keep watching.'],
  ] as const)('names the %s light for a screen reader', async (light, headline, spoken) => {
    await renderLight({ light, label: headline, sub: 'Practice result' });

    expect(screen.getByLabelText(spoken)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Traffic light: still listening')).not.toBeOnTheScreen();
    expect(screen.getByText(headline)).toBeOnTheScreen();
    expect(screen.getByText('Practice result')).toBeOnTheScreen();
  });

  it.each(LIGHTS)('lights only the %s lamp, fully', async (chosen) => {
    await renderLight({ light: chosen, label: 'Go' });
    await advance(SETTLE_MS);

    for (const light of LIGHTS) {
      expect(opacityOf(lamp(light))).toBeCloseTo(light === chosen ? 1 : DIM, 2);
    }
  });

  it('glows in rather than switching on at once', async () => {
    const { update } = await renderLight();
    await advance(SETTLE_MS);

    await update({ light: 'red', label: 'Go to hospital now' });
    await advance(tokens.motion.fast);

    expect(opacityOf(lamp('red'))).toBeGreaterThan(DIM);
    expect(opacityOf(lamp('red'))).toBeLessThan(1);
  });

  it.each([
    ['red', 2],
    ['yellow', 2],
    ['green', 1],
  ] as const)('pulses the %s lamp %i time(s)', async (light, times) => {
    const { update } = await renderLight();
    await update({ light, label: 'Go' });

    expect(await countPulses(lamp(light))).toBe(times);
    await advance(SETTLE_MS);
    expect(scaleOf(lamp(light))).toBeCloseTo(1, 2);
  });

  it('never pulses the lamps that were not chosen', async () => {
    const { update } = await renderLight();
    await update({ light: 'red', label: 'Go' });

    expect(await countPulses(lamp('green'))).toBe(0);
    expect(await countPulses(lamp('yellow'), frameMs * 4)).toBe(0);
  });

  it('snaps straight to the lit lamp, with no pulse, under reduce motion', async () => {
    mockReducedMotion = true;
    const { update } = await renderLight();
    await update({ light: 'red', label: 'Go to hospital now' });

    await advance(frameMs);

    expect(opacityOf(lamp('red'))).toBe(1);
    expect(opacityOf(lamp('green'))).toBeCloseTo(DIM, 5);
    expect(scaleOf(lamp('red'))).toBe(1);
    expect(await countPulses(lamp('red'))).toBe(0);
  });

  it('goes dark again for the next check-in', async () => {
    const { update } = await renderLight({ light: 'yellow', label: 'Watch closely' });
    await advance(SETTLE_MS);

    await update({ light: undefined });
    await advance(SETTLE_MS);

    for (const light of LIGHTS) expect(opacityOf(lamp(light))).toBeCloseTo(DIM, 5);
    expect(screen.getByLabelText('Traffic light: still listening')).toBeOnTheScreen();
  });

  it('changes only opacity and transform while it animates', async () => {
    const { update } = await renderLight();
    const before = Object.fromEntries(LIGHTS.map((light) => [light, { ...animatedStyleOf(lamp(light)) }]));

    await update({ light: 'red', label: 'Go' });
    const seen: Record<string, unknown>[] = [];
    for (let elapsed = 0; elapsed < SETTLE_MS; elapsed += frameMs * 4) {
      await advance(frameMs * 4);
      seen.push({ ...animatedStyleOf(lamp('red')) });
    }

    const changed = new Set<string>();
    for (const style of seen) {
      for (const key of Object.keys(style)) {
        if (JSON.stringify(style[key]) !== JSON.stringify(before.red[key])) changed.add(key);
      }
    }
    expect([...changed].sort()).toEqual(['opacity', 'transform']);
  });
});

describe('TrafficLight colours', () => {
  it.each(['dark', 'light'] as const)(
    'keeps the words readable on the wash of every lamp in the %s theme',
    (mode) => {
      const palette = tokens.color[mode];
      for (const light of LIGHTS) {
        const wash = blendHex(palette[light], palette.surface, tokens.opacity.tint);
        expect(contrastRatio(palette.text, wash)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
