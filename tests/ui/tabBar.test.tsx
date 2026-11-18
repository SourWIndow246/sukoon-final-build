// The bottom tab bar: five labelled tabs and a pill that slides to the active one. It is drawn
// from the props a tab navigator hands to a custom bar, so the tests give it those props.

import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { TabBar } from '../../src/ui/TabBar';

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion,
}));

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;

function translateXOf(element: unknown): number {
  return (animatedStyleOf(element).transform as { translateX: number }[])[0].translateX;
}

const frameMs = 16;
const SETTLE_MS = tokens.motion.slow * 4;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

const NAMES = ['home', 'family', 'chat', 'history', 'settings'];
const ROW_WIDTH = 500;
const SLOT = ROW_WIDTH / NAMES.length;

/** The props a tab navigator gives its bar, with the tab at `index` in front. */
function barProps(index: number, { prevented = false } = {}) {
  const routes = NAMES.map((name) => ({ key: `${name}-key`, name }));
  const emit = jest.fn(() => ({ defaultPrevented: prevented }));
  const navigateToTab = jest.fn();
  const props = {
    state: { index, routes },
    descriptors: Object.fromEntries(routes.map((route) => [route.key, { options: {} }])),
    emitter: { emit },
    navigateToTab,
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
  } as unknown as BottomTabBarProps;
  return { props, emit, navigateToTab };
}

async function renderBar(index: number, options?: { prevented?: boolean }) {
  const bar = barProps(index, options);
  const view = await render(
    <ThemeProvider>
      <TabBar {...bar.props} />
    </ThemeProvider>,
  );
  await fireEvent(screen.getByTestId('tab-row'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: ROW_WIDTH, height: 64 } },
  });
  return { ...bar, view };
}

async function moveTo(view: Awaited<ReturnType<typeof render>>, index: number) {
  await view.rerender(
    <ThemeProvider>
      <TabBar {...barProps(index).props} />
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

describe('TabBar', () => {
  it('names the five tabs Home, Family, Care chat, History and Settings, in that order', async () => {
    await renderBar(1);

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual([
      'Home',
      'Family',
      'Care chat',
      'History',
      'Settings',
    ]);
    // Labels are always on show, never hidden behind the icon.
    for (const label of ['Home', 'Family', 'Care chat', 'History', 'Settings']) {
      expect(screen.getByText(label)).toBeOnTheScreen();
    }
  });

  // Easy reading already enlarges the captions, so Android's own font size may add only a little
  // more before "Settings" breaks across lines in a 70 dp slot.
  it('stops the captions growing past 1.15 times with the system font size', async () => {
    await renderBar(0);

    for (const label of ['Home', 'Family', 'Care chat', 'History', 'Settings']) {
      expect(screen.getByText(label).props.maxFontSizeMultiplier).toBe(1.15);
    }
    expect(tokens.type.scale.large).toBe(1.15);
  });

  it('keeps every label on one line, shrinking it a little if it must', async () => {
    await renderBar(0);

    for (const label of ['Home', 'Family', 'Care chat', 'History', 'Settings']) {
      expect(screen.getByText(label).props.numberOfLines).toBe(1);
      expect(screen.getByText(label).props.adjustsFontSizeToFit).toBe(true);
    }
  });

  it('marks only the tab in front as selected', async () => {
    await renderBar(2);

    expect(screen.getByRole('tab', { name: 'Care chat' })).toBeSelected();
    for (const name of ['Home', 'Family', 'History', 'Settings']) {
      expect(screen.getByRole('tab', { name })).not.toBeSelected();
    }
  });

  it('gives every tab at least a 48 dp touch target', async () => {
    await renderBar(0);

    for (const tab of screen.getAllByRole('tab')) {
      expect(StyleSheet.flatten(tab.props.style).minHeight).toBeGreaterThanOrEqual(tokens.touch);
    }
  });

  it('draws an icon with every label', async () => {
    await renderBar(0);

    const drawings = JSON.stringify(screen.toJSON()).match(/RNSVGSvgView/g) ?? [];
    expect(drawings).toHaveLength(NAMES.length);
  });

  describe('pressing a tab', () => {
    it('announces the press and then goes to that tab', async () => {
      const { emit, navigateToTab } = await renderBar(1);

      await fireEvent.press(screen.getByRole('tab', { name: 'History' }));

      expect(emit).toHaveBeenCalledWith({ type: 'tabPress', target: 'history-key', canPreventDefault: true });
      expect(navigateToTab).toHaveBeenCalledWith('history-key');
    });

    it('does nothing more when the tab is already in front', async () => {
      const { navigateToTab } = await renderBar(1);

      await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));

      expect(navigateToTab).not.toHaveBeenCalled();
    });

    it('stays put when a screen has asked to handle the press itself', async () => {
      const { navigateToTab } = await renderBar(1, { prevented: true });

      await fireEvent.press(screen.getByRole('tab', { name: 'History' }));

      expect(navigateToTab).not.toHaveBeenCalled();
    });

    it('announces a long press without navigating', async () => {
      const { emit, navigateToTab } = await renderBar(1);

      await fireEvent(screen.getByRole('tab', { name: 'Settings' }), 'longPress');

      expect(emit).toHaveBeenCalledWith({ type: 'tabLongPress', target: 'settings-key' });
      expect(navigateToTab).not.toHaveBeenCalled();
    });
  });

  describe('the active pill', () => {
    it('sits behind the tab in front from the first frame, without sliding in from the edge', async () => {
      await renderBar(3);
      await advance(frameMs);

      expect(translateXOf(screen.getByTestId('tab-pill'))).toBe(3 * SLOT);
    });

    it('slides to the new tab with a spring, passing through the places between', async () => {
      const { view } = await renderBar(1);
      await advance(SETTLE_MS);
      const pill = screen.getByTestId('tab-pill');
      expect(translateXOf(pill)).toBeCloseTo(SLOT, 3);

      await moveTo(view, 3);
      await advance(frameMs * 4);
      const midway = translateXOf(pill);
      expect(midway).toBeGreaterThan(SLOT);
      expect(midway).toBeLessThan(3 * SLOT);

      await advance(SETTLE_MS);
      expect(translateXOf(pill)).toBeCloseTo(3 * SLOT, 3);
    });

    it('moves by transform alone: its size and place in the row never change', async () => {
      const { view } = await renderBar(0);
      const before = StyleSheet.flatten(screen.getByTestId('tab-pill').props.style);

      await moveTo(view, 4);
      await advance(SETTLE_MS);
      const after = StyleSheet.flatten(screen.getByTestId('tab-pill').props.style);

      expect(after.width).toBe(before.width);
      expect(after.left).toBe(before.left);
      expect(after.width).toBeLessThan(SLOT);
    });

    it('jumps straight to the new tab with reduce motion on', async () => {
      mockReducedMotion = true;
      const { view } = await renderBar(1);
      await advance(frameMs);

      await moveTo(view, 4);
      await advance(frameMs);

      expect(translateXOf(screen.getByTestId('tab-pill'))).toBe(4 * SLOT);
    });
  });

  describe('colour', () => {
    it('shows the tab in front in the accent on a quiet pill, and the others muted', async () => {
      await renderBar(1);

      const colourOf = (name: string) =>
        StyleSheet.flatten(screen.getByText(name).props.style).color as string;
      expect(colourOf('Family')).toBe(tokens.color.dark.accent);
      expect(colourOf('Home')).toBe(tokens.color.dark.textMuted);
      expect(StyleSheet.flatten(screen.getByTestId('tab-pill').props.style).backgroundColor).toBe(
        tokens.color.dark.raised,
      );
    });
  });
});
