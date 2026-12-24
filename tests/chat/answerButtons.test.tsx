// The answer buttons under a question: big, full width, staggered in, and a tap sends the words
// on the button. Motion runs on Reanimated's real engine under fake timers.

import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { AnswerButtons } from '../../src/chat/AnswerButtons';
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
const opacityOf = (element: unknown) => animatedStyleOf(element).opacity as number;

const frameMs = 16;
const SETTLE_MS = tokens.motion.slow * 4;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

const OPTIONS = ['None of these', 'Yes · one of these', 'Not sure'];

function renderButtons(onPick = jest.fn(), picked: string | null = null, options = OPTIONS) {
  return render(
    <ThemeProvider>
      <AnswerButtons options={options} picked={picked} onPick={onPick} />
    </ThemeProvider>,
  );
}

beforeEach(() => {
  mockReducedMotion = false;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('AnswerButtons', () => {
  it('has one big button for each option, in order', async () => {
    await renderButtons();

    expect(screen.getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual(['None of these', 'Yes, one of these', 'Not sure']);
    for (const button of screen.getAllByRole('button')) {
      expect(StyleSheet.flatten(button.props.style).minHeight).toBeGreaterThanOrEqual(tokens.touch);
    }
  });

  it('sends the words on the button that is tapped', async () => {
    const onPick = jest.fn();
    await renderButtons(onPick);

    await fireEvent.press(screen.getByRole('button', { name: 'Yes, one of these' }));

    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('Yes · one of these');
  });

  it('cannot be tapped while an answer is being sent', async () => {
    const onPick = jest.fn();
    await renderButtons(onPick, 'Not sure');

    await fireEvent.press(screen.getByRole('button', { name: 'None of these' }));

    expect(onPick).not.toHaveBeenCalled();
  });

  it('staggers in, each one a little after the one above it', async () => {
    await renderButtons();
    const [first, , third] = screen.getAllByRole('button').map((b) => b.parent as unknown);
    const opacities = () => [first, third].map(opacityOf);
    expect(opacities()).toEqual([0, 0]);

    await advance(tokens.motion.stagger + frameMs);
    expect(opacityOf(first)).toBeGreaterThan(0);
    expect(opacityOf(third)).toBe(0);

    await advance(SETTLE_MS);
    expect(opacities().map((o) => Math.round(o * 100))).toEqual([100, 100]);
  });

  it('appears at once with reduce motion on', async () => {
    mockReducedMotion = true;
    await renderButtons();

    await advance(frameMs);

    for (const button of screen.getAllByRole('button')) expect(opacityOf(button.parent)).toBe(1);
  });
});

describe('AnswerButtons once one is chosen', () => {
  const button = (name: string) => screen.getByRole('button', { name });
  /** How strongly the button at this place shows, apart from its own coming in. */
  const faded = (name: string) => opacityOf(button(name).parent?.parent);
  const buttons = (picked: string | null) => (
    <ThemeProvider>
      <AnswerButtons options={OPTIONS} picked={picked} onPick={jest.fn()} />
    </ThemeProvider>
  );
  const ticks = (name: string) => within(button(name)).queryAllByTestId('answer-tick', { includeHiddenElements: true });

  it('puts a tick on that one alone', async () => {
    const view = await render(buttons(null));
    for (const name of ['None of these', 'Yes, one of these', 'Not sure']) expect(ticks(name)).toHaveLength(0);

    await view.rerender(buttons('Not sure'));

    expect(ticks('Not sure')).toHaveLength(1);
    expect(ticks('None of these')).toHaveLength(0);
  });

  it('fades the others and keeps that one at full strength', async () => {
    const view = await render(buttons(null));
    await advance(SETTLE_MS);
    expect(faded('None of these')).toBe(1);

    await view.rerender(buttons('Not sure'));
    await advance(frameMs * 3);
    expect(faded('None of these')).toBeLessThan(1);
    expect(faded('None of these')).toBeGreaterThan(tokens.opacity.disabled);

    await advance(SETTLE_MS);
    expect(faded('None of these')).toBeCloseTo(tokens.opacity.disabled);
    expect(faded('Not sure')).toBe(1);
  });

  it('does so at once with reduce motion on', async () => {
    mockReducedMotion = true;
    const view = await render(buttons(null));
    await view.rerender(buttons('Not sure'));
    await advance(frameMs);
    expect(faded('None of these')).toBeCloseTo(tokens.opacity.disabled);
    expect(ticks('Not sure')).toHaveLength(1);
  });
});
