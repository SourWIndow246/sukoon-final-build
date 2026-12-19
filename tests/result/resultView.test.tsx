// The result as a person sees it, without the database: the lamp glows, the needle sweeps, then
// the cards rise in. Motion runs on Reanimated's real engine under fake timers, so the order of
// the sequence and "everything at once with reduce motion" are checked for real.

import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { callEmergency, nearestEmergency } from '../../src/actions/emergency';
import { DISCLAIMER } from '../../src/auth/consent';
import { weatherLine } from '../../src/domain/careCopy';
import type { Lang, Light } from '../../src/domain/types';
import { ResultView } from '../../src/result/ResultView';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import type { Weather } from '../../src/weather/weather';
import { ToastProvider } from '../../src/ui/Toast';
import { member, suggestion } from '../db/fixtures';

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion,
}));
jest.mock('../../src/actions/emergency', () => ({
  callEmergency: jest.fn(),
  nearestEmergency: jest.fn(),
}));

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;
const opacityOf = (element: unknown) => animatedStyleOf(element).opacity as number;
const translateYOf = (element: unknown) =>
  (animatedStyleOf(element).transform as { translateY: number }[])[0].translateY;
const turnOf = (element: unknown) =>
  Number.parseFloat((animatedStyleOf(element).transform as { rotate: string }[])[0].rotate);

const frameMs = 16;
// The lamp glows in first, the needle then sweeps, and the cards come in once it has settled.
const NEEDLE_START_MS = tokens.motion.slow;
const NEEDLE_END_MS = NEEDLE_START_MS + tokens.motion.meter;
const SETTLE_MS = tokens.motion.slow * 4;
const DIM = tokens.opacity.tint;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

const papa = member({ id: 'papa', name: 'Papa', age: 62, face: 2, relation: 'Father' });
const onBack = jest.fn();

type Options = {
  practice?: boolean;
  overrides?: Parameters<typeof suggestion>[1];
  weather?: Weather | null;
  lang?: Lang;
};

async function renderResult(light: Light, { practice = false, overrides, weather, lang }: Options = {}) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <ResultView
          member={papa}
          suggestion={suggestion(light, overrides)}
          practice={practice}
          weather={weather}
          lang={lang}
          onBack={onBack}
        />
      </ToastProvider>
    </ThemeProvider>,
  );
}

// The blocks that rise in once the needle has settled, top to bottom, for a yellow result.
const CARDS = [
  'result-heading',
  'result-section-why',
  'result-section-do',
  'result-section-watch',
  'result-section-how',
  'result-section-doctor',
  'result-export',
];

/** Where each test id first appears in the tree, so the order on the page can be checked. */
function positionsOf(ids: string[]) {
  const tree = JSON.stringify(screen.toJSON());
  return ids.map((id) => tree.indexOf(`"testID":"${id}"`));
}

beforeEach(() => {
  mockReducedMotion = false;
  jest.useFakeTimers();
  onBack.mockReset();
  jest.mocked(callEmergency).mockReset().mockResolvedValue(true);
  jest.mocked(nearestEmergency).mockReset().mockResolvedValue(true);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Result: who and what', () => {
  it('names the person in the header, with their face', async () => {
    await renderResult('green');

    expect(screen.getByRole('header', { name: 'Result for Papa' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('result-header')).getByRole('image')).toBeOnTheScreen();
  });

  it('goes back from the Back button, which has a word on it', async () => {
    await renderResult('green');

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['red', 'Go to hospital now', 'Meter: go to hospital now'],
    ['yellow', 'Watch closely', 'Meter: watch closely'],
    ['green', 'No danger sign in your answers. Keep watching.', 'Meter: no danger sign in your answers. keep watching.'],
  ] as const)('lights the %s lamp and points the meter at it', async (light, headline, meter) => {
    await renderResult(light);

    expect(screen.getByLabelText(`Traffic light: ${light}, ${headline.toLowerCase()}`)).toBeOnTheScreen();
    expect(screen.getByLabelText(meter)).toBeOnTheScreen();
  });

  it("shows the engine's heading, and every line of it, as given", async () => {
    await renderResult('yellow', {
      overrides: {
        heading: 'Keep an eye on it',
        reasons: ['A reason one', 'A reason two'],
        doNow: ['Step one', 'Step two'],
        watchFor: ['Sign one'],
        howToWatch: ['Check it every 4 hours'],
        doctor: "Children's doctor",
      },
    });

    expect(screen.getByRole('header', { name: 'Keep an eye on it' })).toBeOnTheScreen();
    const lines = ['A reason one', 'A reason two', 'Step one', 'Step two', 'Sign one', 'Check it every 4 hours', "Children's doctor"];
    for (const line of lines) expect(screen.getByText(line)).toBeOnTheScreen();
  });

  it('gives every card a heading a screen reader can jump to', async () => {
    await renderResult('yellow');

    for (const title of ['Why', 'What to do', 'Watch for', 'How to watch', 'Who to see']) {
      expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    }
  });

  it('leaves out "How to watch" when there is nothing to watch by', async () => {
    await renderResult('green', { overrides: { howToWatch: [] } });

    expect(screen.queryByRole('header', { name: 'How to watch' })).not.toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'What to do at home' })).toBeOnTheScreen();
  });

  it('no longer shows the disclaimer: it is shown once, when Sukoon is first opened', async () => {
    await renderResult('green');

    expect(screen.getByTestId('result-export')).toBeOnTheScreen();
    expect(screen.queryByText(DISCLAIMER)).not.toBeOnTheScreen();
  });

  it.each(['green', 'yellow', 'red'] as const)('offers to export for the doctor on %s', async (light) => {
    await renderResult(light);

    expect(screen.getByRole('button', { name: 'Export for your doctor' })).toBeOnTheScreen();
  });
});

describe('Result: weather', () => {
  const weather: Weather = { tempC: 41, feelsLikeC: 44, humidity: 30, at: '2026-10-29T06:30:00.000Z' };

  it('shows the weather the check-in was made in', async () => {
    await renderResult('green', { weather });

    expect(screen.getByText(weatherLine(weather, 'English'))).toBeOnTheScreen();
    expect(screen.getByTestId('result-weather')).toBeOnTheScreen();
  });

  it.each([undefined, null])('shows no weather line when the check-in had none (%s)', async (none) => {
    await renderResult('green', { weather: none });

    expect(screen.queryByTestId('result-weather')).not.toBeOnTheScreen();
  });
});

describe('Result: practice tag', () => {
  it('tags a practice result', async () => {
    await renderResult('green', { practice: true });

    expect(screen.getByText('Practice result')).toBeOnTheScreen();
  });

  it('tags a result the engine marked as practice, even if the check-in was not', async () => {
    await renderResult('green', { practice: false, overrides: { practice: true } });

    expect(screen.getByText('Practice result')).toBeOnTheScreen();
  });

  it('tags a result that is not practice as an AI suggestion instead', async () => {
    await renderResult('green', { practice: false });

    expect(screen.queryByText('Practice result')).not.toBeOnTheScreen();
    expect(screen.getByText('AI suggestion — not a medical assessment')).toBeOnTheScreen();
    expect(screen.getByTestId('result-ai-tag')).toBeOnTheScreen();
  });

  it('does not call a practice result an AI suggestion', async () => {
    await renderResult('green', { practice: true });

    expect(screen.queryByText('AI suggestion — not a medical assessment')).not.toBeOnTheScreen();
  });
});

describe('Result: tag and Back in the language of the chat', () => {
  it('keeps the English tag and adds no note or translation in English', async () => {
    await renderResult('green', { practice: true });

    expect(screen.getByText('Practice result')).toBeOnTheScreen();
    expect(screen.queryByTestId('result-tag-note')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it('keeps the English practice tag word for word and adds the Hinglish note under it', async () => {
    await renderResult('green', { practice: true, lang: 'Hinglish' });

    expect(screen.getByText('Practice result')).toBeOnTheScreen();
    expect(screen.getByTestId('result-tag-note')).toHaveTextContent('Yeh practice baatcheet hai — doctor jaisi jaanch nahi');
    expect(screen.getByRole('button', { name: 'Wapas' })).toBeOnTheScreen();
  });

  it('keeps the English AI tag and adds the Hindi note under it', async () => {
    await renderResult('green', { practice: false, lang: 'Hindi' });

    expect(screen.getByText('AI suggestion — not a medical assessment')).toBeOnTheScreen();
    expect(screen.getByTestId('result-tag-note')).toHaveTextContent('AI से बातचीत — डॉक्टर नहीं');
    expect(screen.getByRole('button', { name: 'वापस' })).toBeOnTheScreen();
  });

  it('goes back from the translated button', async () => {
    await renderResult('green', { lang: 'Hindi' });

    await fireEvent.press(screen.getByRole('button', { name: 'वापस' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('Result: red', () => {
  it('puts Call 112 and the nearest emergency department right under the meter, before the cards', async () => {
    await renderResult('red');

    expect(screen.getByRole('button', { name: 'Call 112' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Nearest emergency department' })).toBeOnTheScreen();
    const [meter, actions, heading, why, take] = positionsOf([
      'meter',
      'result-red-actions',
      'result-heading',
      'result-section-why',
      'result-section-take-along',
    ]);
    expect(meter).toBeGreaterThan(-1);
    expect(actions).toBeGreaterThan(meter);
    expect(actions).toBeLessThan(heading);
    expect(heading).toBeLessThan(why);
    expect(why).toBeLessThan(take);
  });

  it('makes Call 112 the red danger button, then Nearest emergency department the quieter one', async () => {
    await renderResult('red');

    const call = StyleSheet.flatten(screen.getByRole('button', { name: 'Call 112' }).props.style);
    const nearest = StyleSheet.flatten(screen.getByRole('button', { name: 'Nearest emergency department' }).props.style);
    expect(call.backgroundColor).toBe(tokens.color.dark.red);
    expect(nearest.backgroundColor).toBe('transparent');
    const [first, second] = positionsOf(['red-call', 'red-nearest']);
    expect(first).toBeGreaterThan(-1);
    expect(first).toBeLessThan(second);
  });

  it('lists what to take along', async () => {
    await renderResult('red');

    expect(screen.getByRole('header', { name: 'What to take along' })).toBeOnTheScreen();
    for (const item of ['Your medicine list', 'Any reports you have', 'Someone to go with you']) {
      expect(screen.getByText(item)).toBeOnTheScreen();
    }
  });

  it.each(['green', 'yellow'] as const)('has no emergency buttons on %s', async (light) => {
    await renderResult(light);

    expect(screen.queryByRole('button', { name: 'Call 112' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Nearest emergency department' })).not.toBeOnTheScreen();
    expect(screen.queryByText('What to take along')).not.toBeOnTheScreen();
  });

  it('opens the dialler from Call 112, and says nothing more when it works', async () => {
    await renderResult('red');

    await fireEvent.press(screen.getByRole('button', { name: 'Call 112' }));

    expect(callEmergency).toHaveBeenCalledTimes(1);
    expect(nearestEmergency).not.toHaveBeenCalled();
    expect(screen.queryByTestId('toast')).not.toBeOnTheScreen();
  });

  it('opens Maps from Nearest emergency department, and says nothing more when it works', async () => {
    await renderResult('red');

    await fireEvent.press(screen.getByRole('button', { name: 'Nearest emergency department' }));

    expect(nearestEmergency).toHaveBeenCalledTimes(1);
    expect(callEmergency).not.toHaveBeenCalled();
    expect(screen.queryByTestId('toast')).not.toBeOnTheScreen();
  });

  it('says in plain words to dial by hand when the dialler will not open', async () => {
    jest.mocked(callEmergency).mockResolvedValue(false);
    await renderResult('red');

    await fireEvent.press(screen.getByRole('button', { name: 'Call 112' }));

    expect(await screen.findByText('Please dial 112 on your phone.')).toBeOnTheScreen();
  });

  it('says in plain words to search Maps by hand when Maps will not open', async () => {
    jest.mocked(nearestEmergency).mockResolvedValue(false);
    await renderResult('red');

    await fireEvent.press(screen.getByRole('button', { name: 'Nearest emergency department' }));

    expect(await screen.findByText('Please open Maps and search for the nearest hospital.')).toBeOnTheScreen();
  });

  it('does not make a person wait for the needle: the red actions arrive with the lamp', async () => {
    await renderResult('red');

    await advance(tokens.motion.base);

    // Well before the needle has started to move, and before any card has appeared.
    expect(turnOf(screen.getByTestId('meter-needle'))).toBe(0);
    expect(opacityOf(screen.getByTestId('result-heading'))).toBe(0);
    expect(opacityOf(screen.getByTestId('result-red-actions'))).toBeGreaterThan(0.5);
  });
});

describe('Result: the sequence', () => {
  it('lights the lamp first, while the needle waits at the green edge', async () => {
    await renderResult('red');
    const lamp = screen.getByTestId('lamp-red');
    expect(opacityOf(lamp)).toBeCloseTo(DIM, 2);

    await advance(NEEDLE_START_MS / 2);

    expect(opacityOf(lamp)).toBeGreaterThan(DIM);
    expect(turnOf(screen.getByTestId('meter-needle'))).toBe(0);
  });

  it('starts the needle once the lamp is lit, and sweeps it to the red zone', async () => {
    await renderResult('red');

    await advance(NEEDLE_START_MS + tokens.motion.meter / 2);
    const part = turnOf(screen.getByTestId('meter-needle'));
    expect(part).toBeGreaterThan(0);
    expect(part).toBeLessThan(150);

    await advance(tokens.motion.meter);
    expect(turnOf(screen.getByTestId('meter-needle'))).toBeCloseTo(150, 1);
  });

  it('keeps every card hidden until the needle has settled', async () => {
    await renderResult('yellow');

    // A few frames at a time, from the first moment to just before the needle comes to rest.
    const step = frameMs * 4;
    let elapsed = 0;
    while (elapsed + step < NEEDLE_END_MS) {
      await advance(step);
      elapsed += step;
      for (const id of CARDS) expect(opacityOf(screen.getByTestId(id))).toBe(0);
    }
    expect(turnOf(screen.getByTestId('meter-needle'))).toBeGreaterThan(0);
  });

  it('then lifts the cards in one after another', async () => {
    await renderResult('yellow');
    const [heading, why, todo, watch] = CARDS.slice(0, 4).map((id) => screen.getByTestId(id));

    await advance(NEEDLE_END_MS + frameMs);
    expect(opacityOf(heading)).toBeGreaterThan(0);
    expect(opacityOf(why)).toBe(0);

    await advance(tokens.motion.stagger);
    expect(opacityOf(why)).toBeGreaterThan(0);
    expect(opacityOf(todo)).toBe(0);

    await advance(tokens.motion.stagger);
    expect(opacityOf(todo)).toBeGreaterThan(0);
    expect(opacityOf(watch)).toBe(0);
  });

  it('ends with every card fully shown and in place', async () => {
    await renderResult('yellow');

    await advance(NEEDLE_END_MS + SETTLE_MS);

    for (const id of CARDS) {
      const card = screen.getByTestId(id);
      expect(opacityOf(card)).toBeCloseTo(1, 2);
      expect(translateYOf(card)).toBeCloseTo(0, 1);
    }
  });

  it('shows everything at once, with the needle at its zone, under reduce motion', async () => {
    mockReducedMotion = true;
    await renderResult('red');

    await advance(frameMs);

    expect(opacityOf(screen.getByTestId('lamp-red'))).toBe(1);
    expect(turnOf(screen.getByTestId('meter-needle'))).toBe(150);
    for (const id of ['result-heading', 'result-section-why', 'result-section-do', 'result-red-actions', 'result-export']) {
      expect(opacityOf(screen.getByTestId(id))).toBe(1);
      expect(translateYOf(screen.getByTestId(id))).toBe(0);
    }
  });
});
