// The bottom tab bar: five labelled tabs on a branch, and a leaf that slides to the active one. It is drawn
// from the props a tab navigator hands to a custom bar, so the tests give it those props.

import { useEffect } from 'react';
import { processColor, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { performAndroidHapticsAsync } from 'expo-haptics';
import { getAnimatedStyle } from 'react-native-reanimated';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { LANGS, LanguageProvider } from '../../src/i18n';
import { ThemeProvider, useTheme } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { TabBar, tabLabels } from '../../src/ui/TabBar';
import { textWidth } from './fontWidth';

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

  describe('the words, on a narrow phone with the largest font', () => {
    function EasyReadingOn() {
      const { restoreEasyReading } = useTheme();
      useEffect(() => restoreEasyReading(true), [restoreEasyReading]);
      return null;
    }
    /** The size a word is written at, and the most the phone's own font setting may make of it. */
    async function sizesAt(phoneWidth: number, easy: boolean) {
      const { props } = barProps(0);
      const { unmount } = await render(
        <ThemeProvider>
          {easy && <EasyReadingOn />}
          <TabBar {...props} />
        </ThemeProvider>,
      );
      const width = phoneWidth - tokens.space[1] * 2;
      await fireEvent(screen.getByTestId('tab-row'), 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width, height: 64 } },
      });
      const word = screen.getByText('Settings');
      const size = StyleSheet.flatten(word.props.style).fontSize as number;
      const most = word.props.maxFontSizeMultiplier as number;
      await unmount();
      return { slot: width / NAMES.length, size, most };
    }

    // A word that is wider than its slot is broken in the middle: "Setting" and an "s" below it.
    it.each([
      [320, false],
      [320, true],
      [360, false],
      [360, true],
      [412, true],
    ])('fit their slot in every language on a %i dp phone, Easy reading %s', async (phoneWidth, easy) => {
      const { slot, size, most } = await sizesAt(phoneWidth, easy);
      const words = LANGS.flatMap((lang) => Object.values(tabLabels(lang))).flatMap((label) => label.split(' '));
      for (const word of words) {
        expect(textWidth(word, 'bold') * size * most).toBeLessThanOrEqual(slot);
      }
      expect(size).toBeGreaterThanOrEqual(tokens.type.tab.fontSize);
      expect(most).toBeGreaterThanOrEqual(1); // Android takes nothing between 0 and 1
      expect(most).toBeLessThanOrEqual(tokens.type.scale.large);
    });

    it('stay as big as Easy reading asks for where there is room', async () => {
      expect((await sizesAt(360, true)).size).toBe(Math.round(tokens.type.tab.fontSize * tokens.type.scale.extraLarge));
      expect((await sizesAt(412, true)).most).toBe(tokens.type.scale.large);
    });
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

    for (const tab of screen.getAllByRole('tab')) {
      expect(JSON.stringify(tab.children)).toContain('RNSVGSvgView');
    }
  });

  it('speaks the language of the app, and takes other words for a tab', async () => {
    const { props } = barProps(0);
    await render(
      <LanguageProvider initialLang="Hindi">
        <ThemeProvider>
          <TabBar {...props} labels={{ settings: 'और' }} />
        </ThemeProvider>
      </LanguageProvider>,
    );
    expect(screen.getByRole('tab', { name: 'परिवार' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'और' })).toBeOnTheScreen();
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

    it('goes there after a slow press too', async () => {
      const { navigateToTab } = await renderBar(1);
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

      await user.longPress(screen.getByRole('tab', { name: 'History' }), { duration: 600 });
      await advance(SETTLE_MS);

      expect(navigateToTab).toHaveBeenCalledTimes(1);
      expect(navigateToTab).toHaveBeenCalledWith('history-key');
      expect(translateXOf(screen.getByTestId('tab-leaf'))).toBeCloseTo(3 * SLOT, 3);
    });
  });

  describe('the leaf', () => {
    it('sits behind the tab in front from the first frame, without sliding in from the edge', async () => {
      await renderBar(3);
      await advance(frameMs);

      expect(translateXOf(screen.getByTestId('tab-leaf'))).toBe(3 * SLOT);
    });

    it('slides to the new tab, passing through the places between and leaning into the move', async () => {
      const { view } = await renderBar(1);
      await advance(SETTLE_MS);
      const leaf = screen.getByTestId('tab-leaf');
      expect(translateXOf(leaf)).toBeCloseTo(SLOT, 3);

      await moveTo(view, 3);
      await advance(tokens.motion.tab / 2);
      const midway = translateXOf(leaf);
      expect(midway).toBeGreaterThan(SLOT);
      expect(midway).toBeLessThan(3 * SLOT);
      const lean = (animatedStyleOf(screen.getByTestId('tab-leaf-lean')).transform as { rotate: string }[])[0].rotate;
      expect(parseFloat(lean)).toBeGreaterThan(0);

      await advance(SETTLE_MS);
      expect(translateXOf(leaf)).toBeCloseTo(3 * SLOT, 3);
    });

    it('sets off when a tab is touched, before the screen has changed', async () => {
      const { navigateToTab } = await renderBar(0);
      await fireEvent(screen.getByRole('tab', { name: 'History' }), 'pressIn');
      await advance(tokens.motion.tab / 2);

      expect(translateXOf(screen.getByTestId('tab-leaf'))).toBeGreaterThan(0);
      expect(navigateToTab).not.toHaveBeenCalled();
    });

    it('goes back when the finger slips off without choosing', async () => {
      await renderBar(0);
      const tab = screen.getByRole('tab', { name: 'History' });
      await fireEvent(tab, 'pressIn');
      await advance(SETTLE_MS);
      expect(translateXOf(screen.getByTestId('tab-leaf'))).toBeCloseTo(3 * SLOT, 3);

      await fireEvent(tab, 'pressOut');
      await advance(SETTLE_MS);
      expect(translateXOf(screen.getByTestId('tab-leaf'))).toBeCloseTo(0, 3);
    });

    it('stays where it is going when the finger lifts and the tab is chosen', async () => {
      await renderBar(0);
      const tab = screen.getByRole('tab', { name: 'History' });
      await fireEvent(tab, 'pressIn');
      await fireEvent(tab, 'pressOut');
      await fireEvent.press(tab);
      await advance(SETTLE_MS);
      expect(translateXOf(screen.getByTestId('tab-leaf'))).toBeCloseTo(3 * SLOT, 3);
    });

    it('goes back when a screen handles the press itself', async () => {
      await renderBar(0, { prevented: true });
      const tab = screen.getByRole('tab', { name: 'History' });
      await fireEvent(tab, 'pressIn');
      await fireEvent.press(tab);
      await advance(SETTLE_MS);
      expect(translateXOf(screen.getByTestId('tab-leaf'))).toBeCloseTo(0, 3);
    });

    it('does not start again when the screen arrives where it is already going', async () => {
      const { view } = await renderBar(0);
      await fireEvent.press(screen.getByRole('tab', { name: 'History' }));
      await advance(tokens.motion.tab / 2);
      await moveTo(view, 3);
      await advance(tokens.motion.tab / 2 + frameMs * 2);
      expect(translateXOf(screen.getByTestId('tab-leaf'))).toBeCloseTo(3 * SLOT, 3);
    });

    it('moves by transform alone: its size and place in the row never change', async () => {
      const { view } = await renderBar(0);
      const before = StyleSheet.flatten(screen.getByTestId('tab-leaf').props.style);

      await moveTo(view, 4);
      await advance(SETTLE_MS);
      const after = StyleSheet.flatten(screen.getByTestId('tab-leaf').props.style);

      expect(after.width).toBe(before.width);
      expect(after.left).toBe(before.left);
      expect(after.width).toBe(SLOT);
    });

    it('jumps straight to the new tab with reduce motion on', async () => {
      mockReducedMotion = true;
      const { view } = await renderBar(1);
      await advance(frameMs);

      await moveTo(view, 4);
      await advance(frameMs);

      expect(translateXOf(screen.getByTestId('tab-leaf'))).toBe(4 * SLOT);
    });
  });

  describe('the icons and words', () => {
    /**
     * The quiet drawing of a tab and its lit one, as opacities. The icon and the word share both
     * styles, and Reanimated's Jest helper follows a shared style only on the last view it is on,
     * which is the word.
     */
    const drawnAt = (index: number) => {
      const lit = screen.getByTestId(`tab-lit-${index}`, { includeHiddenElements: true });
      const quiet = lit.parent!.children[0];
      const opacityOf = (element: unknown) => animatedStyleOf(element).opacity as number;
      return { lit: opacityOf(lit), quiet: opacityOf(quiet) };
    };

    it('lights only the tab in front, in the colour made for the leaf', async () => {
      await renderBar(1);
      await advance(frameMs);

      expect(drawnAt(1)).toEqual({ lit: 1, quiet: 0 });
      expect(drawnAt(0)).toEqual({ lit: 0, quiet: 1 });
      const lit = JSON.stringify(screen.getByTestId('tab-icon-1').children);
      expect(lit).toContain(String(processColor(tokens.color.dark.onPrimary)));
    });

    it('never lets an icon or a word fade out while the leaf is on its way', async () => {
      const { view } = await renderBar(0);
      await moveTo(view, 2);
      for (let ms = 0; ms < tokens.motion.tab + frameMs * 2; ms += frameMs) {
        for (const index of [0, 1, 2]) {
          const { lit, quiet } = drawnAt(index);
          expect(Math.max(lit, quiet)).toBe(1);
        }
        await advance(frameMs);
      }
      await advance(SETTLE_MS);
      expect(drawnAt(2)).toEqual({ lit: 1, quiet: 0 });
    });

    it('gives a screen reader each word once', async () => {
      await renderBar(0);
      for (const label of ['Home', 'Family']) {
        expect(screen.getAllByText(label)).toHaveLength(1);
        expect(screen.getAllByText(label, { includeHiddenElements: true })).toHaveLength(2);
      }
    });

    it('ticks once for a tab that was chosen, and not for the one already open', async () => {
      const touch = jest.mocked(performAndroidHapticsAsync);
      touch.mockClear();
      await renderBar(1);
      await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));
      expect(touch).not.toHaveBeenCalled();
      await fireEvent.press(screen.getByRole('tab', { name: 'History' }));
      expect(touch).toHaveBeenCalledTimes(1);
    });
  });
});
