// The result as a person sees it, without the database. Motion runs on Reanimated's real engine under fake
// timers, so "every word is there from the first frame" and "the lantern plays once" are checked for real.

import { Dimensions, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { callEmergency, nearestEmergency } from '../../src/actions/emergency';
import { DISCLAIMER } from '../../src/auth/consent';
import type { Lang, Light } from '../../src/domain/types';
import { ResultView } from '../../src/result/ResultView';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { ToastProvider } from '../../src/ui/Toast';
import type { Weather } from '../../src/weather/weather';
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
const HIDDEN = { includeHiddenElements: true } as const;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

const papa = member({ id: 'papa', name: 'Papa', age: 62, face: 2, relation: 'Father' });
const onBack = jest.fn();
const onShare = jest.fn();
const onDelete = jest.fn();

type Options = Partial<Parameters<typeof ResultView>[0]> & { overrides?: Parameters<typeof suggestion>[1] };

async function renderResult(light: Light, { practice = false, overrides, ...rest }: Options = {}) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <ResultView
          member={papa}
          suggestion={suggestion(light, overrides)}
          practice={practice}
          onSaveFeedback={async () => undefined}
          onShare={onShare}
          onDelete={onDelete}
          onBack={onBack}
          {...rest}
        />
      </ToastProvider>
    </ThemeProvider>,
  );
}

const litLamps = () => screen.getAllByTestId(/^lamp-.*-on$/, HIDDEN).map((lamp) => lamp.props.testID as string);

/** Where each test id first appears in the tree, so the order on the page can be checked. */
function positionsOf(...ids: string[]) {
  const tree = JSON.stringify(screen.toJSON());
  const at = ids.map((id) => tree.indexOf(`"testID":"${id}"`));
  expect(at).not.toContain(-1);
  return at;
}
const inOrder = (...ids: string[]) => {
  const at = positionsOf(...ids);
  expect(at).toEqual([...at].sort((a, b) => a - b));
};

function phone(change: { width?: number; fontScale?: number }) {
  const now = Dimensions.get('window');
  Dimensions.set({ window: { ...now, ...change }, screen: { ...now, ...change } });
}
const untouched = Dimensions.get('window');

beforeEach(() => {
  mockReducedMotion = false;
  jest.useFakeTimers();
  onBack.mockReset();
  onDelete.mockReset();
  onShare.mockReset().mockResolvedValue(undefined);
  jest.mocked(callEmergency).mockReset().mockResolvedValue(true);
  jest.mocked(nearestEmergency).mockReset().mockResolvedValue(true);
});

afterEach(() => {
  Dimensions.set({ window: untouched, screen: untouched });
  jest.useRealTimers();
});

describe('Result: who and what', () => {
  it('names the person in the header, with their face', async () => {
    await renderResult('green');

    expect(screen.getByRole('header', { name: 'Result for Papa' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('result-header')).getByTestId('leaf-avatar', HIDDEN)).toBeOnTheScreen();
  });

  it('never cuts a long name short', async () => {
    await renderResult('green', { member: { ...papa, name: 'Lakshmi Venkataraman Iyer' } });
    expect(screen.getByText('Result for Lakshmi Venkataraman Iyer').props.numberOfLines).toBeUndefined();
  });

  it('goes back from the Back button, which has a word on it', async () => {
    await renderResult('green');

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['red', 'Go to hospital now'],
    ['yellow', 'Watch closely'],
    ['green', 'No danger sign in your answers. Keep watching.'],
  ] as const)('lights only the %s lantern, says so once to a screen reader and writes it as the one headline', async (light, headline) => {
    await renderResult(light);

    expect(litLamps()).toEqual([`lamp-${light}-on`]);
    const row = screen.getByTestId('lantern-row');
    expect(row).toHaveAccessibleName(headline);
    expect(row.props.accessibilityLiveRegion).toBe(light === 'red' ? 'assertive' : 'polite');
    expect(screen.getByRole('header', { name: headline })).toBeOnTheScreen();
  });

  it("shows the engine's heading, and every line of it, as given", async () => {
    const lines = ['A reason one', 'A reason two', 'Step one', 'Step two', 'Sign one', 'Check it every 4 hours', "Children's doctor"];
    await renderResult('yellow', {
      overrides: {
        heading: 'Keep an eye on it',
        reasons: lines.slice(0, 2),
        doNow: lines.slice(2, 4),
        watchFor: [lines[4]],
        howToWatch: [lines[5]],
        doctor: lines[6],
      },
    });

    expect(screen.getByText('Keep an eye on it')).toBeOnTheScreen();
    for (const line of lines) expect(screen.getByText(line)).toBeOnTheScreen();
  });

  it('does not say the same thing twice when the engine heading only repeats the light', async () => {
    await renderResult('yellow', { overrides: { heading: 'Watch closely' } });
    expect(screen.queryByTestId('result-heading')).not.toBeOnTheScreen();
  });

  it('puts what to do right after the headline, and why last', async () => {
    await renderResult('yellow');
    inOrder('result-headline', 'result-section-do', 'result-section-watch', 'result-section-how', 'result-section-doctor', 'result-section-why', 'result-share', 'result-delete');
  });

  it('gives every part a heading a screen reader can jump to', async () => {
    await renderResult('yellow');

    for (const title of ['Why', 'What to do', 'Watch for', 'How to watch', 'Who to see']) {
      expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    }
  });

  it('says what was wrong and when, so an old result never looks like today’s', async () => {
    await renderResult('yellow', {
      complaint: ' Fever and headache ',
      startedAt: new Date(2026, 11, 9, 10).toISOString(),
      now: new Date(2026, 11, 24, 10),
    });

    expect(screen.getByTestId('result-complaint')).toHaveTextContent('“Fever and headache”');
    expect(screen.getByTestId('result-when')).toHaveTextContent('9 Dec 2026 · 15 days ago');
  });

  it('no longer shows the disclaimer: it is shown once, when Sukoon is first opened', async () => {
    await renderResult('green');
    expect(screen.queryByText(DISCLAIMER)).not.toBeOnTheScreen();
  });
});

describe('Result: sharing and deleting', () => {
  it.each(['green', 'yellow', 'red'] as const)('shares the doctor PDF from the page itself on %s', async (light) => {
    await renderResult(light);

    await fireEvent.press(screen.getByRole('button', { name: 'Share with your doctor' }));

    expect(onShare).toHaveBeenCalledTimes(1);
  });

  it('makes one PDF however often it is pressed, and can be pressed again afterwards', async () => {
    let finish: () => void = () => undefined;
    onShare.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    await renderResult('green');

    await fireEvent.press(screen.getByTestId('result-share'));
    expect(screen.getByTestId('result-share')).toBeBusy();
    await fireEvent.press(screen.getByTestId('result-share'));
    expect(onShare).toHaveBeenCalledTimes(1);

    await act(async () => finish());
    await fireEvent.press(screen.getByTestId('result-share'));
    expect(onShare).toHaveBeenCalledTimes(2);
  });

  it('offers to delete the check-in, in words, at the very end', async () => {
    await renderResult('red');
    inOrder('red-call', 'result-share', 'result-delete');
    await fireEvent.press(screen.getByRole('button', { name: 'Delete this check-in' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});

describe('Result: weather', () => {
  const weather: Weather = { tempC: 41, feelsLikeC: 44, humidity: 30, at: '2026-10-29T06:30:00.000Z' };

  it('shows the weather the check-in was made in, as something past, after everything to do', async () => {
    await renderResult('green', { weather });

    expect(screen.getByTestId('result-weather')).toHaveTextContent('Weather at the time: 41°C, felt like 44°C.');
    inOrder('result-section-do', 'result-section-why', 'result-weather');
  });

  it.each([undefined, null])('shows no weather line when the check-in had none (%s)', async (none) => {
    await renderResult('green', { weather: none });
    expect(screen.queryByTestId('result-weather')).not.toBeOnTheScreen();
  });
});

describe('Result: where it came from', () => {
  it.each([
    ['the check-in was practice', { practice: true }],
    ['the engine marked it as practice', { practice: false, overrides: { practice: true } }],
  ])('says Practice result when %s', async (_why, options) => {
    await renderResult('green', options);

    expect(screen.getByText('Practice result')).toBeOnTheScreen();
    expect(screen.queryByText('AI suggestion — not a medical assessment')).not.toBeOnTheScreen();
  });

  it('says it is an AI suggestion otherwise, with no note to translate in English', async () => {
    await renderResult('green');

    expect(within(screen.getByTestId('result-ai-tag')).getByText('AI suggestion — not a medical assessment')).toBeOnTheScreen();
    expect(screen.queryByText('Practice result')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('result-tag-note')).not.toBeOnTheScreen();
  });

  it.each([
    [true, 'Hinglish', 'Practice result', 'Yeh practice baatcheet hai — doctor jaisi jaanch nahi', 'Wapas'],
    [false, 'Hindi', 'AI suggestion — not a medical assessment', 'AI से बातचीत — डॉक्टर नहीं', 'वापस'],
  ] as [boolean, Lang, string, string, string][])('keeps the English words and adds the note in the language of the chat (practice %s, %s)', async (practice, lang, tag, note, back) => {
    await renderResult('green', { practice, lang });

    expect(screen.getByText(tag)).toBeOnTheScreen();
    expect(screen.getByTestId('result-tag-note')).toHaveTextContent(note);
    expect(screen.getByRole('button', { name: back })).toBeOnTheScreen();
  });
});

describe('Result: red', () => {
  it('has Call 112 in a bar that does not scroll, before anything else on the page', async () => {
    await renderResult('red');

    expect(within(screen.getByTestId('result-red-bar')).getByRole('button', { name: 'Call 112' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('result-page')).queryByRole('button', { name: 'Call 112' })).not.toBeOnTheScreen();
    inOrder('red-call', 'lantern-row', 'result-headline', 'red-nearest', 'result-section-do', 'result-section-take-along', 'result-section-why');
  });

  it.each([1, 1.3, 2])('keeps the bar down to Back and Call 112 when text is large (font size %s)', async (fontScale) => {
    phone({ width: 320, fontScale: Math.fround(fontScale) });
    await renderResult('red');

    const bar = within(screen.getByTestId('result-red-bar'));
    expect(bar.getAllByRole('button').map((button) => button.props.accessibilityLabel)).toEqual(['Back', 'Call 112']);
    expect(bar.queryByText('Result for Papa') === null).toBe(fontScale >= 1.3);
    expect(screen.getByRole('header', { name: 'Result for Papa' })).toBeOnTheScreen();
  });

  it('has no leaves behind it; the other two do', async () => {
    const { unmount } = await renderResult('red');
    expect(screen.queryByTestId('foliage-quiet', HIDDEN)).toBeNull();
    await unmount();
    await renderResult('green');
    expect(screen.getByTestId('foliage-quiet', HIDDEN)).toBeTruthy();
  });

  it('makes Call 112 the only filled button', async () => {
    await renderResult('red');

    const background = (name: string) => StyleSheet.flatten(screen.getByRole('button', { name }).props.style).backgroundColor;
    expect(background('Call 112')).toBe(tokens.color.dark.danger);
    expect(background('Nearest emergency department')).toBe('transparent');
    expect(background('Share with your doctor')).toBe('transparent');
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

  it('opens the dialler and Maps, and says nothing more when they work', async () => {
    await renderResult('red');

    await fireEvent.press(screen.getByRole('button', { name: 'Call 112' }));
    expect(callEmergency).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Nearest emergency department' }));
    expect(nearestEmergency).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId(/-failed$/)).not.toBeOnTheScreen();
  });

  it('keeps the number to dial in the bar, not in a message that goes, when the dialler will not open', async () => {
    jest.mocked(callEmergency).mockResolvedValue(false);
    await renderResult('red');

    await fireEvent.press(screen.getByRole('button', { name: 'Call 112' }));
    await advance(60_000);

    expect(within(screen.getByTestId('result-red-bar')).getByText('Please dial 112 on your phone.')).toBeOnTheScreen();
    expect(screen.queryByTestId('toast')).not.toBeOnTheScreen();
  });
});

describe('Result: the lantern', () => {
  const lamp = (light: Light) => animatedStyleOf(screen.getByTestId(`lamp-${light}-on`, HIDDEN)).opacity;

  it('lights as it drops for a result that has just come, with every word there from the first frame', async () => {
    await renderResult('yellow', { fresh: true });

    expect(lamp('yellow')).toBe(0);
    for (const word of ['Watch closely', 'What to do', 'Drink water', 'Why']) expect(screen.getAllByText(word)[0]).toBeVisible();

    await advance(tokens.motion.slow * 3);
    expect(lamp('yellow')).toBeCloseTo(1, 2);
  });

  it('simply hangs there lit when the result is looked at again', async () => {
    await renderResult('yellow');
    expect(lamp('yellow')).toBe(1);
  });

  it('is lit at once with reduce motion, even for a new result', async () => {
    mockReducedMotion = true;
    await renderResult('red', { fresh: true });
    expect(lamp('red')).toBe(1);
  });
});
