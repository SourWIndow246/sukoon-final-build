// Sukoon's drawn art: what each piece shows, that it stays out of a screen reader's way, that its
// colours can be told apart, and that it moves by opacity and transform alone or, when the phone asks
// for less motion, not at all.

import type { ReactNode } from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { blendHex, contrastRatio } from '../../src/domain/contrast';
import type { Light } from '../../src/domain/types';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import {
  Branch,
  Foliage,
  Lantern,
  LanternRow,
  LightBadge,
  LIGHTS,
  LogoLantern,
  SeverityLeaf,
  Twig,
} from '../../src/ui/art';
import { SIGNS } from '../../src/ui/art/signs';
import { Wordmark } from '../../src/ui/Wordmark';

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion,
}));

const hidden = { includeHiddenElements: true } as const;
const get = (id: string) => screen.getByTestId(id, hidden);
const query = (id: string) => screen.queryByTestId(id, hidden);

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const styleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;
const opacityOf = (id: string) => styleOf(get(id)).opacity as number;
const moveOf = (id: string, key: string) =>
  ((styleOf(get(id)).transform ?? []) as Record<string, number>[]).find((step) => key in step)?.[key];

const frameMs = 16;
const DONE_MS = tokens.motion.slow * 4;
async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

const themed = (children: ReactNode, mode: 'dark' | 'light' = 'dark') => (
  <ThemeProvider initialMode={mode}>{children}</ThemeProvider>
);

/** The path data of everything drawn, in order. */
function drawn(): string[] {
  return Array.from(JSON.stringify(screen.toJSON()).matchAll(/"d":"([^"]*)"/g), (match) => match[1]);
}

beforeEach(() => {
  mockReducedMotion = false;
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('Lantern', () => {
  it.each(LIGHTS)('is unlit until it is told: %s', async (light) => {
    await render(themed(<Lantern light={light} lit={false} size={72} />));

    expect(query(`lamp-${light}-on`)).toBeNull();
    expect(query('glow')).toBeNull();
  });

  it('is simply lit when it is not asked to play, as when a result is opened again', async () => {
    await render(themed(<Lantern light="yellow" lit size={72} cord={32} />));

    expect(opacityOf('lamp-yellow-on')).toBe(1);
    expect(opacityOf('glow')).toBe(1);
    expect(moveOf('lamp-yellow-hang', 'translateY')).toBeCloseTo(0);
  });

  it('drops, then catches, then glows', async () => {
    await render(themed(<Lantern light="yellow" lit size={72} cord={32} play />));
    expect(moveOf('lamp-yellow-hang', 'translateY')).toBeLessThan(0);
    expect(opacityOf('lamp-yellow-on')).toBe(0);

    await advance(frameMs * 6);
    expect(opacityOf('lamp-yellow-on')).toBe(0);

    await advance(DONE_MS);
    expect(moveOf('lamp-yellow-hang', 'translateY')).toBeCloseTo(0);
    expect(opacityOf('lamp-yellow-on')).toBe(1);
    expect(opacityOf('glow')).toBe(1);
  });

  it('never makes red wait: it is lighting from the start', async () => {
    await render(themed(<Lantern light="red" lit size={72} cord={32} play />));

    await advance(frameMs * 6);

    expect(opacityOf('lamp-red-on')).toBeGreaterThan(0.5);
  });

  it('only lights, and does not drop, when it was already hanging there', async () => {
    const ui = (lit: boolean) => themed(<Lantern light="green" lit={lit} size={48} cord={8} play />);
    const view = await render(ui(false));
    await advance(DONE_MS);

    await view.rerender(ui(true));
    await advance(frameMs);
    expect(moveOf('lamp-green-hang', 'translateY')).toBeCloseTo(0);
    expect(opacityOf('lamp-green-on')).toBeLessThan(1);

    await advance(DONE_MS);
    expect(opacityOf('lamp-green-on')).toBe(1);
  });

  it('lights again after it has gone dark', async () => {
    const ui = (lit: boolean) => themed(<Lantern light="green" lit={lit} size={48} play />);
    const view = await render(ui(true));
    await advance(DONE_MS);
    await view.rerender(ui(false));
    expect(query('lamp-green-on')).toBeNull();

    await view.rerender(ui(true));
    await advance(DONE_MS);
    expect(opacityOf('lamp-green-on')).toBe(1);
  });

  it('holds still, lit and in place, with reduce motion', async () => {
    mockReducedMotion = true;
    await render(themed(<Lantern light="yellow" lit size={72} cord={32} play />));

    expect(moveOf('lamp-yellow-hang', 'translateY')).toBeCloseTo(0);
    expect(opacityOf('lamp-yellow-on')).toBe(1);
    expect(opacityOf('glow')).toBe(1);
  });

  it('moves by opacity and transform alone', async () => {
    await render(themed(<Lantern light="yellow" lit size={72} cord={32} play />));
    const parts = ['lamp-yellow-hang', 'lamp-yellow-on', 'glow'];
    const before = parts.map((id) => ({ ...styleOf(get(id)) }));
    const changed = new Set<string>();

    for (let elapsed = 0; elapsed < DONE_MS; elapsed += frameMs * 4) {
      await advance(frameMs * 4);
      parts.forEach((id, i) => {
        const now = styleOf(get(id));
        for (const key of Object.keys(now)) {
          if (JSON.stringify(now[key]) !== JSON.stringify(before[i][key])) changed.add(key);
        }
      });
    }

    expect([...changed].sort()).toEqual(['opacity', 'transform']);
  });

  it('has a different sign in every lamp, so colour is never the only cue', () => {
    expect(new Set(LIGHTS.map((light) => SIGNS[light].d)).size).toBe(3);
  });

  it('can be made out in both themes, lit and unlit', () => {
    // How strongly an unlit ring and its sign are drawn on the housing.
    const UNLIT = 0.8;
    for (const mode of ['dark', 'light'] as const) {
      const c = tokens.color[mode];
      for (const light of LIGHTS) {
        expect(contrastRatio(c[light], c.lantern)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(blendHex(c[light], c.lantern, UNLIT), c.lantern)).toBeGreaterThanOrEqual(3);
      }
      // The housing's edge is what sets it apart from the page.
      expect(contrastRatio(c.outline, c.bg)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('LanternRow', () => {
  const lit = () => LIGHTS.filter((light) => query(`lamp-${light}-on`) !== null);

  it('hangs all three unlit while there is no light', async () => {
    await render(themed(<LanternRow light={null} lang="English" />));

    expect(lit()).toEqual([]);
    expect(screen.getByLabelText('Three lamps, none lit yet')).toBeOnTheScreen();
  });

  it.each(LIGHTS)('lights the %s one, bigger than the others', async (chosen) => {
    await render(themed(<LanternRow light={chosen} lang="English" />));

    expect(lit()).toEqual([chosen]);
    const width = (light: Light) => get(`lamp-${light}`).props.style.width as number;
    for (const light of LIGHTS) {
      if (light !== chosen) expect(width(chosen)).toBeGreaterThan(width(light));
    }
  });

  it('shows its words from the first frame, whatever is still moving', async () => {
    await render(themed(<LanternRow light="red" lang="Hinglish" play />));

    for (const word of ['Ghar par dekhbhal', 'Nazar rakhein', 'Turant madad ki zaroorat']) {
      expect(screen.getByText(word)).toBeOnTheScreen();
    }
  });

  it('is only the lanterns, all one size, when compact', async () => {
    await render(themed(<LanternRow light="red" lang="English" compact />));

    expect(screen.queryByText(/\S/)).toBeNull();
    expect(screen.getByLabelText('Urgent')).toBeOnTheScreen();
    expect(new Set(LIGHTS.map((light) => get(`lamp-${light}`).props.style.width as number)).size).toBe(1);
  });
});

describe('Twig', () => {
  const leavesIn = (d: string) => (d.match(/M/g) ?? []).length;

  it('has one leaf for each question, open or waiting', async () => {
    await render(themed(<Twig done={3} total={8} />));

    // The twig itself, five still to come, two that opened before, and the newest.
    expect(drawn().map(leavesIn)).toEqual([1, 5, 2, 1]);
  });

  it.each([
    [0, 6, [1, 6]],
    [6, 6, [1, 5, 1]],
    [9, 6, [1, 5, 1]],
  ])('copes with %i of %i', async (done, total, leaves) => {
    await render(themed(<Twig done={done} total={total} />));

    expect(drawn().map(leavesIn)).toEqual(leaves);
  });

  it('opens a leaf for a new answer, from its own stem', async () => {
    const ui = (done: number) => themed(<Twig done={done} total={8} />);
    const view = await render(ui(2));
    // Two answers were already there: nothing opens again.
    expect(opacityOf('twig-new-leaf')).toBe(1);

    await view.rerender(ui(3));
    expect(opacityOf('twig-new-leaf')).toBeLessThan(1);
    expect(moveOf('twig-new-leaf', 'scale')).toBeGreaterThan(0);

    await advance(DONE_MS);
    expect(opacityOf('twig-new-leaf')).toBeCloseTo(1, 2);
    expect(moveOf('twig-new-leaf', 'scale')).toBeCloseTo(1, 2);
  });

  it('has the leaf already open with reduce motion', async () => {
    mockReducedMotion = true;
    const ui = (done: number) => themed(<Twig done={done} total={8} />);
    const view = await render(ui(2));
    await view.rerender(ui(3));

    expect(opacityOf('twig-new-leaf')).toBe(1);
  });
});

describe('the rest of the art', () => {
  it.each(['crown', 'corner', 'quiet'] as const)('draws %s foliage as a few big shapes that never change', async (variant) => {
    const ui = (height: number) => themed(<Foliage variant={variant} width={360} height={height} />);
    const view = await render(ui(200));
    const first = drawn();
    expect(first.length).toBeLessThanOrEqual(5);

    await view.rerender(ui(260));
    expect(drawn()).toEqual(first);
  });

  it('draws the same branch for the same seed, and another for another', async () => {
    const view = await render(themed(<Branch width={360} seed={2} />));
    const first = drawn();
    await view.rerender(themed(<Branch width={360} seed={3} />));
    const other = drawn();
    await view.rerender(themed(<Branch width={360} seed={2} />));

    expect(other).not.toEqual(first);
    expect(drawn()).toEqual(first);
    for (const d of first) expect(d).not.toMatch(/NaN|undefined/);
  });

  it('bends the leaf further the worse it is', async () => {
    const pictures: string[] = [];
    for (const level of [0, 1, 2] as const) {
      const { unmount } = await render(themed(<SeverityLeaf level={level} />));
      pictures.push(drawn().join());
      await unmount();
    }
    expect(new Set(pictures).size).toBe(3);
  });

  it('gives each badge its own sign, and an unfinished check-in an empty ring', async () => {
    for (const light of LIGHTS) {
      const { unmount } = await render(themed(<LightBadge light={light} size={28} />));
      expect(drawn()).toEqual([SIGNS[light].d]);
      await unmount();
    }
    await render(themed(<LightBadge light={null} size={28} />));
    expect(drawn()).toEqual([]);
  });

  it('is all hidden from screen readers', async () => {
    await render(
      themed(
        <>
          <Lantern light="green" lit size={72} />
          <LogoLantern size={72} />
          <Twig done={1} total={4} />
          <SeverityLeaf level={1} />
          <LightBadge light="red" size={28} />
          <Branch width={360} />
          <Foliage variant="quiet" width={360} height={100} />
        </>,
      ),
    );

    for (const id of [
      'lamp-green',
      'logo-lantern',
      'twig',
      'severity-leaf-1',
      'light-badge-red',
      'branch',
      'foliage-quiet',
    ]) {
      expect({ id, hidden: get(id).props.importantForAccessibility }).toEqual({ id, hidden: 'no-hide-descendants' });
    }
    expect(screen.queryByRole('image')).toBeNull();
  });
});

describe('Wordmark', () => {
  it('draws the roof and then lights the lamp', async () => {
    await render(themed(<Wordmark />));
    expect(opacityOf('wordmark-light')).toBe(0);

    await advance(tokens.motion.base + tokens.motion.slow * 4);
    expect(opacityOf('wordmark-light')).toBeCloseTo(1);
  });

  it('is already drawn when it is told to be still', async () => {
    await render(themed(<Wordmark still />));

    expect(query('wordmark-light')).toBeNull();
    expect(screen.getByText('sukoon')).toBeOnTheScreen();
  });

  it('can take another colour, for a dark veil in the light theme', async () => {
    await render(themed(<Wordmark still color={tokens.color.dark.text} />, 'light'));

    expect(screen.getByText('sukoon')).toHaveStyle({ color: tokens.color.dark.text });
  });
});
