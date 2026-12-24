// The big illustrated tile for one family member, and the matching "add" tile. Motion runs on
// Reanimated's real engine under fake timers, as in the kit tests: tiles rise and fade in one
// after another, press down on touch, and snap into place with reduce motion on.

import { Dimensions, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { LanguageProvider } from '../../src/i18n';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { AddTile, FaceTile } from '../../src/ui/FaceTile';
import { member } from '../db/fixtures';

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion,
}));

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;

function opacityOf(element: unknown): number {
  return animatedStyleOf(element).opacity as number;
}

function translateYOf(element: unknown): number {
  return (animatedStyleOf(element).transform as { translateY: number }[])[0].translateY;
}

function scaleOf(element: unknown): number {
  return (animatedStyleOf(element).transform as { scale: number }[])[0].scale;
}

const frameMs = 16;
const SETTLE_MS = tokens.motion.slow * 4;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

const papa = member({ id: 'papa', name: 'Papa', age: 62, face: 2, conditions: ['Diabetes', 'BP'] });

function renderTile(ui: React.ReactElement) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

beforeEach(() => {
  mockReducedMotion = false;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('FaceTile', () => {
  it('shows the face, the name, and the age with the first condition', async () => {
    await renderTile(<FaceTile member={papa} index={0} onPress={jest.fn()} onLongPress={jest.fn()} />);

    // Hidden from a screen reader, because the name is written right beneath it.
    expect(screen.getByTestId('leaf-avatar', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText('Papa')).toBeOnTheScreen();
    expect(screen.getByText('62 years · Diabetes')).toBeOnTheScreen();
  });

  it('shows just the age, with its unit, when no condition is recorded', async () => {
    const child = member({ id: 'aarav', name: 'Aarav', age: 7, face: 0 });
    await renderTile(<FaceTile member={child} index={0} onPress={jest.fn()} onLongPress={jest.fn()} />);

    expect(screen.getByText('7 years')).toBeOnTheScreen();
  });

  it('is one button a screen reader names in words, with a hint about the long press', async () => {
    await renderTile(<FaceTile member={papa} index={0} onPress={jest.fn()} onLongPress={jest.fn()} />);
    const tile = screen.getByRole('button', { name: 'Papa, 62 years, Diabetes' });

    // The dot between age and condition is for the eye; spoken, it would be read out.
    expect(tile.props.accessibilityLabel).not.toContain('·');
    expect(tile.props.accessibilityHint).toMatch(/press and hold/i);
  });

  it('gives the name and the line beneath it two lines each, so they are not cut', async () => {
    const long = member({ id: 'x', name: 'N'.repeat(60), conditions: ['C'.repeat(60)] });
    await renderTile(<FaceTile member={long} index={0} onPress={jest.fn()} onLongPress={jest.fn()} />);

    expect(screen.getByText('N'.repeat(60)).props.numberOfLines).toBe(2);
    expect(screen.getByText(/^40 years · C+$/).props.numberOfLines).toBe(2);
  });

  it('calls onPress for a tap and onLongPress for a press and hold', async () => {
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    await renderTile(<FaceTile member={papa} index={0} onPress={onPress} onLongPress={onLongPress} />);
    const tile = screen.getByRole('button', { name: /^Papa/ });

    await fireEvent.press(tile);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onLongPress).not.toHaveBeenCalled();

    await fireEvent(tile, 'longPress');
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  it('puts the face beside the words when text is large, so they have the width', async () => {
    const before = Dimensions.get('window');
    await act(async () => Dimensions.set({ window: { ...before, fontScale: Math.fround(1.3) } }));
    await renderTile(<FaceTile member={papa} index={0} onPress={jest.fn()} onLongPress={jest.fn()} />);
    expect(screen.getByRole('button')).toHaveStyle({ flexDirection: 'row' });
    await act(async () => Dimensions.set({ window: before }));
  });

  it('gives a baby an age in months', async () => {
    const baby = member({ id: 'b', name: 'Chhotu', age: 0, ageMonths: 8 });
    await renderTile(<FaceTile member={baby} index={0} onPress={jest.fn()} />);
    expect(screen.getByText('8 months')).toBeOnTheScreen();
  });

  it('says of someone who has died that they are remembered, and nothing about their health', async () => {
    const nana = member({ id: 'n', name: 'Nana', age: 81, passedAway: true, conditions: ['Diabetes'] });
    await renderTile(<FaceTile member={nana} index={0} onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Nana, In our memory' })).toBeOnTheScreen();
    expect(screen.queryByText(/Diabetes/)).toBeNull();
  });

  it('speaks the language of the app', async () => {
    await render(
      <LanguageProvider initialLang="Hindi">
        <ThemeProvider>
          <FaceTile member={member({ id: 'p', name: 'Papa', age: 62 })} index={0} onPress={jest.fn()} />
        </ThemeProvider>
      </LanguageProvider>,
    );
    expect(screen.getByText('62 साल')).toBeOnTheScreen();
  });

  it('is a large target, well over 48 dp', async () => {
    await renderTile(<FaceTile member={papa} index={0} onPress={jest.fn()} onLongPress={jest.fn()} />);
    const face = screen.getByTestId('leaf-avatar', { includeHiddenElements: true });

    expect(StyleSheet.flatten(face.props.style).width).toBeGreaterThanOrEqual(tokens.touch * 2);
  });

  describe('arriving', () => {
    it('rises 16 dp while fading in', async () => {
      await renderTile(<FaceTile member={papa} index={0} onPress={jest.fn()} onLongPress={jest.fn()} />);
      const tile = screen.getByTestId('face-tile-papa');
      expect(opacityOf(tile)).toBe(0);
      expect(translateYOf(tile)).toBe(tokens.space[3]);

      await advance(SETTLE_MS);

      expect(opacityOf(tile)).toBeCloseTo(1, 2);
      expect(translateYOf(tile)).toBeCloseTo(0, 1);
    });

    it('starts each tile 45 ms after the one before it', async () => {
      await renderTile(
        <>
          <FaceTile member={member({ id: 'a', name: 'A' })} index={0} onPress={jest.fn()} onLongPress={jest.fn()} />
          <FaceTile member={member({ id: 'b', name: 'B' })} index={1} onPress={jest.fn()} onLongPress={jest.fn()} />
          <FaceTile member={member({ id: 'c', name: 'C' })} index={2} onPress={jest.fn()} onLongPress={jest.fn()} />
        </>,
      );
      const [a, b, c] = ['a', 'b', 'c'].map((id) => screen.getByTestId(`face-tile-${id}`));

      // Half-way through the first gap: the first tile is moving, the others have not begun.
      await advance(tokens.motion.stagger / 2 + frameMs);
      expect(opacityOf(a)).toBeGreaterThan(0);
      expect(opacityOf(b)).toBe(0);
      expect(opacityOf(c)).toBe(0);

      // Past one gap the second starts; the third waits for two.
      await advance(tokens.motion.stagger);
      expect(opacityOf(b)).toBeGreaterThan(0);
      expect(opacityOf(c)).toBe(0);

      await advance(tokens.motion.stagger);
      expect(opacityOf(c)).toBeGreaterThan(0);

      await advance(SETTLE_MS);
      for (const tile of [a, b, c]) expect(opacityOf(tile)).toBeCloseTo(1, 2);
    });

    it('does not make a tile far down a long list wait to appear', async () => {
      await renderTile(<FaceTile member={papa} index={40} onPress={jest.fn()} onLongPress={jest.fn()} />);
      const tile = screen.getByTestId('face-tile-papa');

      // The first eight are staggered; a tile after that arrives with the eighth, not 40 gaps later.
      await advance(tokens.motion.stagger * 8 + SETTLE_MS);

      expect(opacityOf(tile)).toBeCloseTo(1, 2);
    });

    it('is in place at once with reduce motion on', async () => {
      mockReducedMotion = true;
      await renderTile(<FaceTile member={papa} index={3} onPress={jest.fn()} onLongPress={jest.fn()} />);
      const tile = screen.getByTestId('face-tile-papa');

      await advance(frameMs);

      expect(opacityOf(tile)).toBe(1);
      expect(translateYOf(tile)).toBe(0);
    });
  });

  describe('press feedback', () => {
    it('springs down to the press scale while a finger is on, and back on release', async () => {
      await renderTile(<FaceTile member={papa} index={0} onPress={jest.fn()} onLongPress={jest.fn()} />);
      await advance(SETTLE_MS);
      const tile = screen.getByRole('button', { name: /^Papa/ });
      expect(scaleOf(tile)).toBe(1);

      await fireEvent(tile, 'pressIn');
      await advance(SETTLE_MS);
      expect(scaleOf(tile)).toBeCloseTo(tokens.motion.pressScale, 5);

      await fireEvent(tile, 'pressOut');
      await advance(SETTLE_MS);
      expect(scaleOf(tile)).toBeCloseTo(1, 5);
    });
  });
});

describe('AddTile', () => {
  it('is a button saying what it does and how many places are left', async () => {
    const onPress = jest.fn();
    await renderTile(<AddTile label="Add a family member" caption="1 of 5 free places left" index={4} onPress={onPress} />);

    const tile = screen.getByRole('button', { name: 'Add a family member, 1 of 5 free places left' });
    expect(screen.getByText('Add a family member')).toBeOnTheScreen();
    expect(screen.getByText('1 of 5 free places left')).toBeOnTheScreen();

    await fireEvent.press(tile);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is outlined with a dashed line, so it reads as a place waiting to be filled', async () => {
    await renderTile(<AddTile label="Add a family member" caption="1 of 5 free places left" index={0} onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: /^Add a family member/ })).toHaveStyle({ borderStyle: 'dashed' });
  });

  it('rises in with the same stagger', async () => {
    await renderTile(<AddTile label="Add a family member" caption="x" index={2} onPress={jest.fn()} />);
    const tile = screen.getByTestId('add-tile');
    expect(opacityOf(tile)).toBe(0);

    await advance(SETTLE_MS);

    expect(opacityOf(tile)).toBeCloseTo(1, 2);
  });
});
