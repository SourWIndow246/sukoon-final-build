// The three small lanterns pinned at the top of the care chat: they hang unlit until the chat ends,
// then the chosen one lights. How a lantern moves is tested in art.test.tsx.

import { render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import type { Lang, Light } from '../../src/domain/types';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { TrafficLight } from '../../src/ui/TrafficLight';

const LIGHTS: Light[] = ['green', 'yellow', 'red'];
const STILL_LISTENING = 'Still listening…';
const WAITING_SUB = 'The light turns on once Sukoon is sure';
const hidden = { includeHiddenElements: true } as const;

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the style.
const styleOf = getAnimatedStyle as unknown as (element: unknown) => { opacity: number };

/** Everything a screen reader would stop at. */
const stops = () => {
  const found: string[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (typeof node !== 'object' || node === null) return;
    const { props, children } = node as { props: { accessible?: boolean; testID?: string }; children: unknown };
    if (props.accessible === true) found.push(props.testID ?? '?');
    walk(children);
  };
  walk(screen.toJSON());
  return found;
};

type Props = { light?: Light; label?: string; sub?: string; lang?: Lang; play?: boolean };

async function renderLight(first: Props = {}) {
  const ui = ({ light, label = STILL_LISTENING, sub = WAITING_SUB, lang, play }: Props) => (
    <ThemeProvider initialMode="dark">
      <TrafficLight light={light} label={label} sub={sub} lang={lang} play={play} />
    </ThemeProvider>
  );
  const view = await render(ui(first));
  return { ...view, update: (next: Props) => view.rerender(ui(next)) };
}

const lit = () => LIGHTS.filter((light) => screen.queryByTestId(`lamp-${light}-on`, hidden) !== null);

describe('TrafficLight before a result', () => {
  it('has three lamps, none of them lit, and says it is still listening', async () => {
    await renderLight();

    expect(LIGHTS.filter((light) => screen.queryByTestId(`lamp-${light}`, hidden))).toEqual(LIGHTS);
    expect(lit()).toEqual([]);
    expect(screen.getByLabelText('Traffic light: still listening')).toBeOnTheScreen();
    expect(stops()).toEqual(['traffic-light']);
    expect(screen.getByText(STILL_LISTENING)).toBeOnTheScreen();
    expect(screen.getByText(WAITING_SUB)).toBeOnTheScreen();
  });
});

describe('TrafficLight with a result', () => {
  it.each([
    ['red', 'Go to hospital now', 'Traffic light: red, go to hospital now'],
    ['yellow', 'Watch closely', 'Traffic light: yellow, watch closely'],
    [
      'green',
      'No danger sign in your answers. Keep watching.',
      'Traffic light: green, no danger sign in your answers. keep watching.',
    ],
  ] as const)('names the %s light for a screen reader, once', async (light, headline, spoken) => {
    await renderLight({ light, label: headline, sub: 'Practice result' });

    expect(screen.getByLabelText(spoken)).toBeOnTheScreen();
    expect(stops()).toEqual(['traffic-light']);
    expect(screen.getByTestId('traffic-light').props.accessibilityLiveRegion).toBe('polite');
    expect(screen.queryByLabelText('Traffic light: still listening')).not.toBeOnTheScreen();
    expect(screen.getByText(headline)).toBeOnTheScreen();
    expect(screen.getByText('Practice result')).toBeOnTheScreen();
  });

  it.each(LIGHTS)('lights only the %s lamp', async (light) => {
    await renderLight({ light, label: 'Go' });

    expect(lit()).toEqual([light]);
  });

  const lampOpacity = () => styleOf(screen.getByTestId('lamp-yellow-on', hidden)).opacity;

  it('shows the lamp coming on when the chat ends', async () => {
    const { update } = await renderLight();
    await update({ light: 'yellow', label: 'Watch closely' });

    expect(lampOpacity()).toBeLessThan(0.5);
  });

  it('is simply lit when it opens on a result that is already known', async () => {
    await renderLight({ light: 'yellow', label: 'Watch closely' });

    expect(lampOpacity()).toBe(1);
  });

  it('plays the next result after an old one was put away', async () => {
    const { update } = await renderLight({ light: 'yellow', label: 'Watch closely' });
    await update({ light: undefined });
    await update({ light: 'yellow', label: 'Watch closely' });

    expect(lampOpacity()).toBeLessThan(0.5);
  });

  it('can be told either way', async () => {
    await renderLight({ light: 'yellow', label: 'Watch closely', play: true });

    expect(lampOpacity()).toBeLessThan(0.5);
  });

  it('goes dark again for the next check-in', async () => {
    const { update } = await renderLight({ light: 'yellow', label: 'Watch closely' });

    await update({ light: undefined });

    expect(lit()).toEqual([]);
    expect(screen.getByLabelText('Traffic light: still listening')).toBeOnTheScreen();
  });

  it('says it in the language of the chat', async () => {
    await renderLight({ light: 'red', label: 'अभी अस्पताल जाएँ', lang: 'Hindi' });

    expect(screen.getByLabelText('बत्ती: लाल, अभी अस्पताल जाएँ')).toBeOnTheScreen();
  });
});
