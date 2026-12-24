// The three small lanterns pinned at the top of the care chat: they hang unlit until the chat ends,
// then the chosen one lights. How a lantern moves is tested in art.test.tsx.

import { render, screen } from '@testing-library/react-native';

import type { Lang, Light } from '../../src/domain/types';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { TrafficLight } from '../../src/ui/TrafficLight';

const LIGHTS: Light[] = ['green', 'yellow', 'red'];
const STILL_LISTENING = 'Still listening…';
const WAITING_SUB = 'The light turns on once Sukoon is sure';
const hidden = { includeHiddenElements: true } as const;

type Props = { light?: Light; label?: string; sub?: string; lang?: Lang };

async function renderLight(first: Props = {}) {
  const ui = ({ light, label = STILL_LISTENING, sub = WAITING_SUB, lang }: Props) => (
    <ThemeProvider initialMode="dark">
      <TrafficLight light={light} label={label} sub={sub} lang={lang} />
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
    expect(screen.getByTestId('traffic-light').props.accessible).toBe(true);
    expect(screen.getByTestId('traffic-light').props.accessibilityLiveRegion).toBe('polite');
    expect(screen.queryByLabelText('Traffic light: still listening')).not.toBeOnTheScreen();
    expect(screen.getByText(headline)).toBeOnTheScreen();
    expect(screen.getByText('Practice result')).toBeOnTheScreen();
  });

  it.each(LIGHTS)('lights only the %s lamp', async (light) => {
    await renderLight({ light, label: 'Go' });

    expect(lit()).toEqual([light]);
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
