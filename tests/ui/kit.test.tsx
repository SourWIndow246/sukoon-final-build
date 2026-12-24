// The UI kit every screen is built from: type, buttons, cards, chips, sheet, toast, tag input
// and the illustrated faces. Motion runs on Reanimated's real engine under fake timers, so
// "springs to the end state" and "snaps with reduce motion" are both checked for real.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useState, type ReactElement } from 'react';
import { AccessibilityInfo, Dimensions, Pressable, StyleSheet, Text as RNText } from 'react-native';
import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { performAndroidHapticsAsync } from 'expo-haptics';
import { createGestureController } from 'react-native-gesture-handler/jest-utils';
import { getAnimatedStyle } from 'react-native-reanimated';

import { contrastRatio } from '../../src/domain/contrast';
import { LanguageProvider } from '../../src/i18n';
import { ThemeProvider, type ThemeMode } from '../../src/theme/ThemeProvider';
import { leafCorner, tokens } from '../../src/theme/tokens';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/Card';
import { Chip } from '../../src/ui/Chip';
import { FaceAvatar } from '../../src/ui/FaceAvatar';
import { FACES, faceLabel } from '../../src/ui/faces';
import { HomeIcon } from '../../src/ui/icons';
import { project, rubberBand } from '../../src/ui/motion';
import { PressableScale } from '../../src/ui/PressableScale';
import { Screen } from '../../src/ui/Screen';
import { Sheet } from '../../src/ui/Sheet';
import { TagInput } from '../../src/ui/TagInput';
import { Text } from '../../src/ui/Text';
import { ToastProvider, useToast, type ToastKind } from '../../src/ui/Toast';

// Reduce motion is an Android setting; here a flag stands in for it.
let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedMotion,
}));

async function renderUi(ui: ReactElement, mode: ThemeMode = 'dark') {
  return render(<ThemeProvider initialMode={mode}>{ui}</ThemeProvider>);
}

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;

function scaleOf(element: unknown): number {
  const { transform } = animatedStyleOf(element) as { transform: { scale: number }[] };
  return transform[0].scale;
}

function translateYOf(element: unknown): number {
  const { transform } = animatedStyleOf(element) as { transform: { translateY: number }[] };
  return transform[0].translateY;
}

function opacityOf(element: unknown): number {
  return (animatedStyleOf(element) as { opacity: number }).opacity;
}

const frameMs = 16;

// Long enough for any spring or fade in the kit to finish.
const SETTLE_MS = tokens.motion.slow * 4;

async function settle() {
  await act(async () => {
    jest.advanceTimersByTime(SETTLE_MS);
  });
}

// A value set on the UI side shows on the next frame; with reduce motion that is the end state.
async function nextFrame() {
  await act(async () => {
    jest.advanceTimersByTime(frameMs);
  });
}

beforeEach(() => {
  mockReducedMotion = false;
});

describe('Text', () => {
  it('maps each variant to its token type style, with body at 17', async () => {
    await renderUi(
      <>
        <Text variant="display">Display line</Text>
        <Text variant="title">Title line</Text>
        <Text>Body line</Text>
        <Text variant="label">Label line</Text>
        <Text variant="caption">Caption line</Text>
      </>,
    );
    const { h1, h2, body, bodyStrong, caption } = tokens.type;

    expect(screen.getByText('Display line')).toHaveStyle(h1);
    expect(screen.getByText('Title line')).toHaveStyle(h2);
    expect(screen.getByText('Body line')).toHaveStyle(body);
    expect(screen.getByText('Body line')).toHaveStyle({ fontSize: 17 });
    expect(screen.getByText('Label line')).toHaveStyle(bodyStrong);
    expect(screen.getByText('Caption line')).toHaveStyle(caption);
  });

  it('uses the heading face for display and title, and the reading face for everything else', async () => {
    await renderUi(
      <>
        <Text variant="display">Display line</Text>
        <Text variant="title">Title line</Text>
        <Text>Body line</Text>
        <Text variant="caption">Caption line</Text>
      </>,
    );
    const { heading, regular } = tokens.type.family;
    expect(screen.getByText('Display line')).toHaveStyle({ fontFamily: heading });
    expect(screen.getByText('Title line')).toHaveStyle({ fontFamily: heading });
    expect(screen.getByText('Body line')).toHaveStyle({ fontFamily: regular });
    expect(screen.getByText('Caption line')).toHaveStyle({ fontFamily: regular });
  });

  it('colours text with the theme, and muted text with the muted colour', async () => {
    await renderUi(
      <>
        <Text>Plain</Text>
        <Text muted>Quiet</Text>
      </>,
      'light',
    );
    expect(screen.getByText('Plain')).toHaveStyle({ color: tokens.color.light.text });
    expect(screen.getByText('Quiet')).toHaveStyle({ color: tokens.color.light.textMuted });
  });

  it('passes numberOfLines through', async () => {
    await renderUi(<Text numberOfLines={2}>A long line</Text>);
    expect(screen.getByText('A long line')).toHaveProp('numberOfLines', 2);
  });

  it('follows the phone font size setting', async () => {
    await renderUi(<Text>Scales</Text>);
    expect(screen.getByText('Scales').props.allowFontScaling).not.toBe(false);
  });

  // Laila and Mukta both hold Devanagari, so Hindi is drawn by the same pen as the rest.
  it('keeps the same faces for Hindi as for Latin', async () => {
    await renderUi(
      <>
        <Text>नमस्ते दादी</Text>
        <Text variant="title">सुकून</Text>
        <Text variant="label">दवाइयाँ</Text>
      </>,
    );
    const { regular, heading, bold } = tokens.type.family;
    expect(screen.getByText('नमस्ते दादी')).toHaveStyle({ fontFamily: regular });
    expect(screen.getByText('सुकून')).toHaveStyle({ fontFamily: heading });
    expect(screen.getByText('दवाइयाँ')).toHaveStyle({ fontFamily: bold });
  });

  it('gives Hindi lines more room than Latin so the vowel marks are not clipped', async () => {
    await renderUi(
      <>
        <Text variant="display">सुकून</Text>
        <Text variant="display">Sukoon</Text>
      </>,
    );
    const hindi = StyleSheet.flatten(screen.getByText('सुकून').props.style).lineHeight;
    const latin = StyleSheet.flatten(screen.getByText('Sukoon').props.style).lineHeight;
    expect(hindi).toBeGreaterThan(latin);
  });

  // Android 14 scales a font size and a line height separately, so at 200% a fixed line height is
  // barely taller than the letters. The font's own spacing always fits.
  it('leaves the line height of headings and Hindi to the font once the phone makes text bigger', async () => {
    const before = Dimensions.get('window');
    await act(async () => Dimensions.set({ window: { ...before, fontScale: 2 } }));
    await renderUi(
      <>
        <Text variant="display">A long heading</Text>
        <Text variant="title">सुकून</Text>
        <Text>नमस्ते</Text>
        <Text>Plain words</Text>
      </>,
    );
    const lineHeightOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).lineHeight;
    expect(lineHeightOf('A long heading')).toBeUndefined();
    expect(lineHeightOf('सुकून')).toBeUndefined();
    expect(lineHeightOf('नमस्ते')).toBeUndefined();
    expect(lineHeightOf('Plain words')).toBe(tokens.type.body.lineHeight);
    await act(async () => Dimensions.set({ window: before }));
  });

  it('shows text on a hero card in the colour made for it', async () => {
    await renderUi(
      <Card tone="hero">
        <Text>On hero</Text>
        <Text muted>Also on hero</Text>
      </Card>,
      'light',
    );
    expect(screen.getByText('On hero')).toHaveStyle({ color: tokens.color.light.onHero });
    expect(screen.getByText('Also on hero')).toHaveStyle({ color: tokens.color.light.onHero });
  });
});

describe('Button', () => {
  it('is a button named by its label, at least 48 dp tall', async () => {
    await renderUi(<Button label="Save" onPress={jest.fn()} />);
    const button = screen.getByRole('button', { name: 'Save' });

    expect(button).toBeOnTheScreen();
    expect(StyleSheet.flatten(button.props.style).minHeight).toBeGreaterThanOrEqual(48);
    expect(button).toHaveStyle({ minHeight: tokens.touch });
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderUi(<Button label="Save" onPress={onPress} />);

    await user.press(screen.getByRole('button', { name: 'Save' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('fills the primary variant with the primary colour', async () => {
    await renderUi(<Button label="Save" onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveStyle({
      backgroundColor: tokens.color.dark.primary,
    });
    expect(screen.getByText('Save')).toHaveStyle({ color: tokens.color.dark.onPrimary });
  });

  it('outlines the secondary variant and leaves it unfilled', async () => {
    await renderUi(<Button label="Back" variant="secondary" onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Back' })).toHaveStyle({
      backgroundColor: 'transparent',
      borderColor: tokens.color.dark.accent,
      borderWidth: tokens.border.strong,
    });
    expect(screen.getByText('Back')).toHaveStyle({ color: tokens.color.dark.accent });
  });

  it('shows the ghost variant as plain accent text', async () => {
    await renderUi(<Button label="Skip" variant="ghost" onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Skip' })).toHaveStyle({ backgroundColor: 'transparent' });
    expect(screen.getByText('Skip')).toHaveStyle({ color: tokens.color.dark.accent });
  });

  it.each(['dark', 'light'] as const)('keeps the danger label readable in the %s theme', async (mode) => {
    await renderUi(<Button label="Remove" variant="danger" onPress={jest.fn()} />, mode);
    const palette = tokens.color[mode];

    expect(screen.getByRole('button', { name: 'Remove' })).toHaveStyle({ backgroundColor: palette.danger });
    const label = StyleSheet.flatten(screen.getByText('Remove').props.style).color as string;
    expect(contrastRatio(label, palette.danger)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['dark', 'light'] as const)('keeps the hero label readable on its button in the %s theme', async (mode) => {
    await renderUi(<Button label="Start a care chat" variant="hero" onPress={jest.fn()} />, mode);
    const palette = tokens.color[mode];
    const button = screen.getByRole('button', { name: 'Start a care chat' });

    // Made for the hero panel: a light button with a hero-coloured label.
    expect(button).toHaveStyle({ backgroundColor: palette.onHero });
    const label = StyleSheet.flatten(screen.getByText('Start a care chat').props.style).color as string;
    expect(label).toBe(palette.hero);
    expect(contrastRatio(label, palette.onHero)).toBeGreaterThanOrEqual(4.5);
  });

  it('draws an icon beside the label, never instead of it', async () => {
    await renderUi(<Button label="Add" icon={HomeIcon} onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Add' })).toBeOnTheScreen();
    expect(screen.getByText('Add')).toBeOnTheScreen();
    expect(JSON.stringify(screen.toJSON())).toContain('RNSVGSvgView');
  });

  it('shows a spinner, reports busy and ignores presses while loading', async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderUi(<Button label="Save" loading onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Save' });

    expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    await user.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it.each(['dark', 'light'] as const)(
    'keeps a disabled button readable, but without the fill of one that works, in the %s theme',
    async (mode) => {
      const palette = tokens.color[mode];
      for (const variant of ['primary', 'secondary', 'danger', 'ghost', 'hero'] as const) {
        const { unmount } = await renderUi(<Button label="Send" variant={variant} disabled onPress={jest.fn()} />, mode);
        const button = StyleSheet.flatten(screen.getByRole('button', { name: 'Send' }).props.style);
        const label = StyleSheet.flatten(screen.getByText('Send').props.style).color as string;

        expect(button.backgroundColor).toBe('transparent');
        expect(button.opacity).toBeUndefined();
        for (const behind of variant === 'hero' ? [palette.hero] : [palette.bg, palette.surface]) {
          expect(contrastRatio(label, behind)).toBeGreaterThanOrEqual(4.5);
        }
        await unmount();
      }
    },
  );

  it('has leaf corners', async () => {
    await renderUi(<Button label="Save" onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveStyle(leafCorner('button'));
  });

  it('is taller for the one thing a screen is there for', async () => {
    await renderUi(<Button label="Start a care chat" size="large" onPress={jest.fn()} />);
    const { minHeight } = StyleSheet.flatten(screen.getByRole('button').props.style);
    expect(minHeight).toBeGreaterThan(tokens.touch + tokens.space[1]);
  });

  it('ignores presses when disabled', async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderUi(<Button label="Save" disabled onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Save' });

    expect(button).toBeDisabled();
    expect(screen.queryByTestId('button-spinner')).toBeNull();
    await user.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  describe('press feedback', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('springs down to 0.97 while pressed and back to 1 on release', async () => {
      await renderUi(<Button label="Save" onPress={jest.fn()} />);
      const button = screen.getByRole('button', { name: 'Save' });
      expect(scaleOf(button)).toBe(1);

      await fireEvent(button, 'pressIn');
      expect(scaleOf(button)).toBeGreaterThan(tokens.motion.pressScale);
      await settle();
      expect(scaleOf(button)).toBeCloseTo(0.97, 5);

      await fireEvent(button, 'pressOut');
      await settle();
      expect(scaleOf(button)).toBeCloseTo(1, 5);
    });

    it('snaps straight to the end state with reduce motion on', async () => {
      mockReducedMotion = true;
      await renderUi(<Button label="Save" onPress={jest.fn()} />);
      const button = screen.getByRole('button', { name: 'Save' });

      await fireEvent(button, 'pressIn');
      await nextFrame();
      expect(scaleOf(button)).toBe(0.97);

      await fireEvent(button, 'pressOut');
      await nextFrame();
      expect(scaleOf(button)).toBe(1);
    });

    it('gives no press feedback while disabled', async () => {
      await renderUi(<Button label="Save" disabled onPress={jest.fn()} />);
      const button = screen.getByRole('button', { name: 'Save' });

      await fireEvent(button, 'pressIn');
      await settle();
      expect(scaleOf(button)).toBe(1);
    });
  });
});

describe('PressableScale', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('goes down like a button, a small one further, and passes the touches on', async () => {
    const onPressIn = jest.fn();
    await renderUi(
      <>
        <PressableScale testID="wide" onPressIn={onPressIn} />
        <PressableScale testID="round" small />
      </>,
    );
    await fireEvent(screen.getByTestId('wide'), 'pressIn');
    await fireEvent(screen.getByTestId('round'), 'pressIn');
    await settle();
    expect(onPressIn).toHaveBeenCalledTimes(1);
    expect(scaleOf(screen.getByTestId('wide'))).toBeCloseTo(tokens.motion.pressScale, 5);
    expect(scaleOf(screen.getByTestId('round'))).toBeCloseTo(tokens.motion.pressScaleSmall, 5);
  });
});

describe('where a pull is heading', () => {
  it('counts a quick short flick for more than a slow one', () => {
    expect(project(1000)).toBeGreaterThan(project(200));
    expect(project(-1000)).toBe(-project(1000));
    expect(project(0)).toBe(0);
  });

  it('gives less and less past the edge, and never more than the size it is given', () => {
    const first = rubberBand(20, 100);
    const next = rubberBand(40, 100) - first;
    expect(first).toBeLessThan(20);
    expect(next).toBeLessThan(first);
    expect(rubberBand(10_000, 100)).toBeLessThan(100);
    expect(rubberBand(-20, 100)).toBe(-first);
  });
});

describe('Card', () => {
  it.each([
    ['surface', 'surface'],
    ['raised', 'raised'],
    ['hero', 'hero'],
  ] as const)('paints the %s tone with the %s colour', async (tone, key) => {
    await renderUi(
      <Card tone={tone} testID="card">
        <Text>Inside</Text>
      </Card>,
    );
    expect(screen.getByTestId('card')).toHaveStyle({ backgroundColor: tokens.color.dark[key] });
    expect(screen.getByText('Inside')).toBeOnTheScreen();
  });

  it('defaults to the surface tone with leaf corners, told apart by colour alone', async () => {
    await renderUi(<Card testID="card" />);
    expect(screen.getByTestId('card')).toHaveStyle({
      backgroundColor: tokens.color.dark.surface,
      ...leafCorner('card'),
    });
    expect(StyleSheet.flatten(screen.getByTestId('card').props.style).borderWidth).toBeUndefined();
  });
});

describe('Chip', () => {
  it('is a button named by its label, at least 48 dp tall', async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderUi(<Chip label="Diabetes" onPress={onPress} />);
    const chip = screen.getByRole('button', { name: 'Diabetes' });

    expect(chip).toHaveStyle({ minHeight: tokens.touch });
    await user.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows selection in more than colour and tells screen readers', async () => {
    await renderUi(
      <>
        <Chip label="Chosen" selected onPress={jest.fn()} />
        <Chip label="Not chosen" onPress={jest.fn()} />
      </>,
    );
    const chosen = screen.getByRole('button', { name: 'Chosen' });
    const other = screen.getByRole('button', { name: 'Not chosen' });

    expect(chosen).toBeSelected();
    expect(other).not.toBeSelected();
    expect(chosen).toHaveStyle({ backgroundColor: tokens.color.dark.primary });
    expect(screen.getByText('Chosen')).toHaveStyle({ color: tokens.color.dark.onPrimary });
    expect(other).toHaveStyle({ backgroundColor: tokens.color.dark.surface });
    // A tick appears beside the selected label, so selection is not colour alone.
    expect(JSON.stringify(chosen.children)).toContain('RNSVGSvgView');
    expect(JSON.stringify(other.children)).not.toContain('RNSVGSvgView');
  });

  it('keeps its width when it is chosen, so its neighbours never move', async () => {
    await renderUi(
      <>
        <Chip label="Chosen" selected onPress={jest.fn()} />
        <Chip label="Not chosen" onPress={jest.fn()} />
      </>,
    );
    const boxOf = (name: string) => StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
    expect(boxOf('Chosen').paddingHorizontal).toBe(boxOf('Not chosen').paddingHorizontal);
    expect(boxOf('Chosen').borderWidth).toBe(boxOf('Not chosen').borderWidth);
    // The tick lies in that padding, outside the row that the words are laid out in.
    const tick = screen.getByRole('button', { name: 'Chosen' }).children[0] as unknown as { props: { style: unknown } };
    expect(tick).toHaveStyle({ position: 'absolute' });
  });

  it('gives a label that wraps room above and below, and never grows past its row', async () => {
    await renderUi(<Chip label="More serious than Sukoon said" onPress={jest.fn()} />);
    expect(screen.getByRole('button')).toHaveStyle({ paddingVertical: tokens.space[1], maxWidth: '100%' });
    expect(screen.getByText('More serious than Sukoon said')).toHaveStyle({ flexShrink: 1 });
  });

  it('marks what runs in the family in the colour kept for it', async () => {
    await renderUi(<Chip label="Diabetes" tone="kin" selected onPress={jest.fn()} />);
    expect(screen.getByRole('button')).toHaveStyle({ backgroundColor: tokens.color.dark.kin });
    expect(screen.getByText('Diabetes')).toHaveStyle({ color: tokens.color.dark.onKin });
  });

  it('is only a label, not a button a screen reader offers, when it has nothing to do', async () => {
    await renderUi(<Chip label="Diabetes" />);

    expect(screen.getByText('Diabetes')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('is a chip in size and selection when it is only a label, but filled so it does not look like a choice', async () => {
    await renderUi(
      <>
        <Chip label="Plain" />
        <Chip label="Picked" selected />
      </>,
    );
    const plain = screen.getByText('Plain').parent!;
    const picked = screen.getByText('Picked').parent!;

    expect(plain).toHaveStyle({ minHeight: tokens.touch, backgroundColor: tokens.color.dark.raised });
    expect(picked).toHaveStyle({ backgroundColor: tokens.color.dark.primary });
    // The tick still marks a selected label, so selection is not colour alone.
    expect(JSON.stringify(picked.children)).toContain('RNSVGSvgView');
  });

  describe('press feedback', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('springs down to 0.97 while pressed and snaps with reduce motion', async () => {
      await renderUi(<Chip label="Diabetes" onPress={jest.fn()} />);
      const chip = screen.getByRole('button', { name: 'Diabetes' });

      await fireEvent(chip, 'pressIn');
      expect(scaleOf(chip)).toBeGreaterThan(tokens.motion.pressScale);
      await settle();
      expect(scaleOf(chip)).toBeCloseTo(0.97, 5);
      await fireEvent(chip, 'pressOut');
      await settle();

      mockReducedMotion = true;
      await renderUi(<Chip label="Asthma" onPress={jest.fn()} />);
      const still = screen.getByRole('button', { name: 'Asthma' });
      await fireEvent(still, 'pressIn');
      await nextFrame();
      expect(scaleOf(still)).toBe(tokens.motion.pressScale);
    });
  });

  describe('its tick', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());
    const tickOf = (name: string) => screen.getByRole('button', { name }).children[0];
    const chip = (selected: boolean) => (
      <ThemeProvider>
        <Chip label="Diabetes" onPress={jest.fn()} selected={selected} />
      </ThemeProvider>
    );

    it('is simply there on a chip that was chosen before the screen opened', async () => {
      await render(chip(true));
      expect(opacityOf(tickOf('Diabetes'))).toBe(1);
      await nextFrame();
      expect(opacityOf(tickOf('Diabetes'))).toBe(1);
    });

    it('comes in each time the chip is chosen', async () => {
      const { rerender } = await render(chip(true));
      for (let time = 0; time < 2; time += 1) {
        await rerender(chip(false));
        await settle();
        await rerender(chip(true));
        await nextFrame();
        expect(opacityOf(tickOf('Diabetes'))).toBeLessThan(1);
        await settle();
        expect(opacityOf(tickOf('Diabetes'))).toBe(1);
      }
    });
  });
});

describe('Screen', () => {
  it('fills the screen with the theme background and shows a heading when given a title', async () => {
    await renderUi(
      <Screen title="Family" testID="screen">
        <Text>Members</Text>
      </Screen>,
      'light',
    );
    expect(screen.getByTestId('screen')).toHaveStyle({ backgroundColor: tokens.color.light.bg });
    expect(screen.getByRole('header', { name: 'Family' })).toBeOnTheScreen();
    expect(screen.getByText('Members')).toBeOnTheScreen();
  });

  it('draws a backdrop behind everything, for the eye only, and drops it when text is large', async () => {
    const page = (
      <Screen backdrop={<RNText>leaves</RNText>}>
        <Text>Members</Text>
      </Screen>
    );
    const { unmount } = await renderUi(page);
    expect(screen.queryByText('leaves')).toBeNull(); // hidden from screen readers
    const backdrop = screen.getByTestId('screen-backdrop', { includeHiddenElements: true });
    expect(backdrop).toHaveProp('pointerEvents', 'none');
    await unmount();

    const before = Dimensions.get('window');
    await act(async () => Dimensions.set({ window: { ...before, fontScale: 2 } }));
    await renderUi(page);
    expect(screen.queryByTestId('screen-backdrop', { includeHiddenElements: true })).toBeNull();
    await act(async () => Dimensions.set({ window: before }));
  });

  it('has no heading without a title', async () => {
    await renderUi(
      <Screen>
        <Text>Members</Text>
      </Screen>,
    );
    expect(screen.queryByRole('header')).toBeNull();
  });

  it('scrolls only when asked to', async () => {
    const { unmount } = await renderUi(
      <Screen>
        <Text>Fixed</Text>
      </Screen>,
    );
    expect(JSON.stringify(screen.toJSON())).not.toContain('RCTScrollView');
    await unmount();

    await renderUi(
      <Screen scroll>
        <Text>Scrolling</Text>
      </Screen>,
    );
    expect(JSON.stringify(screen.toJSON())).toContain('RCTScrollView');
    expect(screen.getByText('Scrolling')).toBeOnTheScreen();
  });
});

describe('Sheet', () => {
  function Content() {
    return <Text>Inside the sheet</Text>;
  }

  it('shows nothing until it is visible', async () => {
    await renderUi(
      <Sheet visible={false} onClose={jest.fn()}>
        <Content />
      </Sheet>,
    );
    expect(screen.queryByText('Inside the sheet')).toBeNull();
  });

  it('shows its content when visible', async () => {
    await renderUi(
      <Sheet visible onClose={jest.fn()}>
        <Content />
      </Sheet>,
    );
    expect(screen.getByText('Inside the sheet')).toBeOnTheScreen();
  });

  it('closes with its own button, which a screen reader finds after the heading', async () => {
    const onClose = jest.fn();
    const user = userEvent.setup();
    await renderUi(
      <Sheet visible title="Remove Papa?" onClose={onClose}>
        <Content />
      </Sheet>,
    );
    const order = JSON.stringify(screen.toJSON());
    expect(screen.getByRole('header', { name: 'Remove Papa?' })).toBeOnTheScreen();
    expect(order.indexOf('Remove Papa?')).toBeLessThan(order.indexOf('"Close"'));
    // The dimmed page behind is for a finger only, so there is one Close and not two.
    expect(screen.getAllByRole('button')).toHaveLength(1);

    await user.press(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the dimmed page behind it is tapped', async () => {
    const onClose = jest.fn();
    await renderUi(
      <Sheet visible onClose={onClose}>
        <Content />
      </Sheet>,
    );
    await fireEvent.press(screen.getByTestId('sheet-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('cannot be closed any way at all while it is busy', async () => {
    const onClose = jest.fn();
    await renderUi(
      <Sheet visible dismissable={false} onClose={onClose}>
        <Content />
      </Sheet>,
    );
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    await fireEvent.press(screen.getByTestId('sheet-backdrop'));
    await act(async () => screen.root!.props.onRequestClose());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes on the Android back button', async () => {
    const onClose = jest.fn();
    await renderUi(
      <Sheet visible onClose={onClose}>
        <Content />
      </Sheet>,
    );

    // The modal reports the hardware back press through onRequestClose.
    await act(async () => screen.root!.props.onRequestClose());

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  describe('motion', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('slides up from below the screen and fades the backdrop in', async () => {
      await renderUi(
        <Sheet visible onClose={jest.fn()}>
          <Content />
        </Sheet>,
      );
      const panel = screen.getByTestId('sheet-panel');
      const backdrop = screen.getByTestId('sheet-backdrop');
      expect(translateYOf(panel)).toBeGreaterThan(0);
      expect(opacityOf(backdrop)).toBeLessThan(tokens.opacity.scrim);

      await settle();

      expect(translateYOf(panel)).toBeCloseTo(0, 1);
      expect(opacityOf(backdrop)).toBeCloseTo(tokens.opacity.scrim, 5);
    });

    it('is in place at once with reduce motion on', async () => {
      mockReducedMotion = true;
      await renderUi(
        <Sheet visible onClose={jest.fn()}>
          <Content />
        </Sheet>,
      );
      await nextFrame();
      expect(translateYOf(screen.getByTestId('sheet-panel'))).toBe(0);
      expect(opacityOf(screen.getByTestId('sheet-backdrop'))).toBe(tokens.opacity.scrim);
    });

    // 220 ms and it is gone: an unseen sheet used to swallow taps for about 600.
    it('stops taking touches as soon as it is out of sight', async () => {
      const { rerender } = await renderUi(
        <Sheet visible onClose={jest.fn()}>
          <Content />
        </Sheet>,
      );
      await settle();
      await rerender(
        <ThemeProvider initialMode="dark">
          <Sheet visible={false} onClose={jest.fn()}>
            <Content />
          </Sheet>
        </ThemeProvider>,
      );
      await act(async () => {
        jest.advanceTimersByTime(tokens.motion.base + frameMs * 3);
      });
      expect(screen.queryByText('Inside the sheet')).toBeNull();
    });

    it('travels only its own height once it is measured, so it is in sight at once', async () => {
      await renderUi(
        <Sheet visible onClose={jest.fn()}>
          <Content />
        </Sheet>,
      );
      const panel = screen.getByTestId('sheet-panel');
      await fireEvent(panel, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 300 } } });
      await nextFrame();
      expect(translateYOf(panel)).toBeGreaterThan(0);
      expect(translateYOf(panel)).toBeLessThan(300);
    });

    it('moves a screen reader on to the heading once it is open', async () => {
      const move = jest.mocked(AccessibilityInfo.sendAccessibilityEvent);
      move.mockClear();
      await renderUi(
        <Sheet visible title="Remove Papa?" onClose={jest.fn()}>
          <Content />
        </Sheet>,
      );
      await settle();
      expect(move).toHaveBeenCalledWith(expect.anything(), 'focus');
    });

    describe('pulled by a finger', () => {
      const HEIGHT = 400;

      /** A sheet as a screen holds one: closing it is the screen's own decision. */
      function Held({ keep = false, busy = false }: { keep?: boolean; busy?: boolean }) {
        const [visible, setVisible] = useState(true);
        return (
          <Sheet visible={visible} dismissable={!busy} onClose={() => !keep && setVisible(false)}>
            <Content />
          </Sheet>
        );
      }

      async function openSheet(props: { keep?: boolean; busy?: boolean } = {}) {
        await renderUi(<Held {...props} />);
        const panel = screen.getByTestId('sheet-panel');
        await fireEvent(panel, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: HEIGHT } } });
        await settle();
        return panel;
      }

      async function pull(by: number, velocityY: number, { release = true } = {}) {
        const finger = createGestureController<{ translationY: number; velocityY: number }>('sheet-pull');
        await act(async () => {
          finger.begin();
          finger.activate({ translationY: 0, velocityY: 0 });
          finger.update({ translationY: by, velocityY });
        });
        await nextFrame();
        if (release) await act(async () => finger.end({ translationY: by, velocityY }));
      }

      it('follows the finger one to one, and the dimming follows the sheet', async () => {
        const panel = await openSheet();
        await pull(100, 0, { release: false });
        expect(translateYOf(panel)).toBeCloseTo(100, 3);
        expect(opacityOf(screen.getByTestId('sheet-backdrop'))).toBeCloseTo(tokens.opacity.scrim * 0.75, 3);
      });

      it('gives less and less when it is pulled up past its place', async () => {
        const panel = await openSheet();
        await pull(-200, 0, { release: false });
        expect(translateYOf(panel)).toBeLessThan(0);
        expect(translateYOf(panel)).toBeGreaterThan(-tokens.touch * 2);
      });

      it('goes back when it is let go of near its place', async () => {
        const panel = await openSheet();
        await pull(60, 0);
        await settle();
        expect(translateYOf(panel)).toBeCloseTo(0, 1);
        expect(screen.getByText('Inside the sheet')).toBeOnTheScreen();
      });

      it('closes on a short quick flick, and on a long slow pull', async () => {
        await openSheet();
        await pull(40, 1500);
        await settle();
        expect(screen.queryByText('Inside the sheet')).toBeNull();
        await screen.unmount();

        await openSheet();
        await pull(300, 0);
        await settle();
        expect(screen.queryByText('Inside the sheet')).toBeNull();
      });

      it('comes back when the screen keeps it open', async () => {
        const panel = await openSheet({ keep: true });
        await pull(300, 1500);
        await settle();
        await settle();
        expect(translateYOf(panel)).toBeCloseTo(0, 1);
      });

      it('cannot be pulled while it is busy', async () => {
        const panel = await openSheet({ busy: true });
        await pull(300, 1500);
        await settle();
        expect(translateYOf(panel)).toBeCloseTo(0, 1);
      });

      it('is gone at once with reduce motion when it is let go of', async () => {
        mockReducedMotion = true;
        await openSheet();
        await pull(300, 0);
        await nextFrame();
        expect(screen.queryByText('Inside the sheet')).toBeNull();
      });
    });

    it('slides away before it is removed', async () => {
      const { rerender } = await renderUi(
        <Sheet visible onClose={jest.fn()}>
          <Content />
        </Sheet>,
      );
      await settle();

      await rerender(
        <ThemeProvider initialMode="dark">
          <Sheet visible={false} onClose={jest.fn()}>
            <Content />
          </Sheet>
        </ThemeProvider>,
      );
      // Still on screen while it slides down.
      expect(screen.getByText('Inside the sheet')).toBeOnTheScreen();

      await settle();
      expect(screen.queryByText('Inside the sheet')).toBeNull();
    });

    it('is removed at once with reduce motion on', async () => {
      mockReducedMotion = true;
      const { rerender } = await renderUi(
        <Sheet visible onClose={jest.fn()}>
          <Content />
        </Sheet>,
      );

      await rerender(
        <ThemeProvider initialMode="dark">
          <Sheet visible={false} onClose={jest.fn()}>
            <Content />
          </Sheet>
        </ThemeProvider>,
      );

      expect(screen.queryByText('Inside the sheet')).toBeNull();
    });
  });
});

describe('Toast', () => {
  function Trigger({ text, kind, stays }: { text: string; kind?: ToastKind; stays?: boolean }) {
    const toast = useToast();
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`Say ${text}`} onPress={() => toast.show(text, kind, { stays })}>
        <RNText>trigger</RNText>
      </Pressable>
    );
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows the text as a polite announcement, then takes it away after a few seconds', async () => {
    await renderUi(
      <ToastProvider>
        <Trigger text="Saved" />
      </ToastProvider>,
    );
    expect(screen.queryByText('Saved')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Say Saved' }));

    expect(screen.getByText('Saved')).toBeOnTheScreen();
    expect(screen.getByTestId('toast')).toHaveProp('accessibilityLiveRegion', 'polite');

    await act(async () => {
      jest.advanceTimersByTime(tokens.motion.toast - tokens.motion.fast);
    });
    expect(screen.getByText('Saved')).toBeOnTheScreen();

    await settle();
    expect(screen.queryByText('Saved')).toBeNull();
  });

  const say = (name: string) => fireEvent.press(screen.getByRole('button', { name: `Say ${name}` }));
  const pass = (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms);
    });

  it('stays longer the longer it is', async () => {
    const long = 'Voice typing sends what you say to Google. '.repeat(3);
    await renderUi(
      <ToastProvider>
        <Trigger text={long} />
      </ToastProvider>,
    );
    await say(long);
    await pass(tokens.motion.toast + tokens.motion.slow * 4);
    expect(screen.getByText(long)).toBeOnTheScreen();

    await pass(long.length * tokens.motion.toastPerLetter);
    expect(screen.queryByText(long)).toBeNull();
  });

  it('gives the time the phone asks for, for someone who needs longer', async () => {
    jest.mocked(AccessibilityInfo.getRecommendedTimeoutMillis).mockResolvedValueOnce(60_000);
    await renderUi(
      <ToastProvider>
        <Trigger text="Saved" />
      </ToastProvider>,
    );
    await say('Saved');
    await pass(50_000);
    expect(screen.getByText('Saved')).toBeOnTheScreen();
    await pass(12_000);
    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('keeps an important message until it is closed', async () => {
    await renderUi(
      <ToastProvider>
        <Trigger text="Please dial 112 on your phone." kind="error" stays />
      </ToastProvider>,
    );
    await say('Please dial 112 on your phone.');
    await pass(120_000);
    expect(screen.getByText('Please dial 112 on your phone.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'OK' }));
    await settle();
    expect(screen.queryByText('Please dial 112 on your phone.')).toBeNull();
  });

  it('comes in at the top, clear of the tabs, Send and the keyboard', async () => {
    await renderUi(
      <ToastProvider>
        <Trigger text="Saved" />
      </ToastProvider>,
    );
    await say('Saved');
    const drawn = JSON.stringify(screen.toJSON());
    expect(drawn).toContain('"position":"absolute","left":0,"right":0,"top":0');
    expect(translateYOf(screen.getByTestId('toast'))).toBeLessThanOrEqual(0);
  });

  it('tells a failure from a success by its sign and by touch, and says a failure at once', async () => {
    const touch = jest.mocked(performAndroidHapticsAsync);
    touch.mockClear();
    await renderUi(
      <ToastProvider>
        <Trigger text="Saved" kind="success" />
        <Trigger text="Could not save" kind="error" />
      </ToastProvider>,
    );
    await say('Saved');
    const drawing = () => JSON.stringify(screen.getByTestId('toast').children[0], ['type', 'props', 'children', 'd']);
    const saved = drawing();
    expect(touch.mock.calls).toEqual([['confirm']]);

    await say('Could not save');
    expect(drawing()).not.toBe(saved);
    expect(touch.mock.calls[1]).toEqual(['reject']);
    expect(screen.getByTestId('toast')).toHaveProp('accessibilityLiveRegion', 'assertive');
  });

  describe('under a finger', () => {
    async function shown(stays = false) {
      await renderUi(
        <ToastProvider>
          <Trigger text="Saved" stays={stays} />
        </ToastProvider>,
      );
      await say('Saved');
      await settle();
      return createGestureController<{ translationY: number; velocityY: number }>('toast-pull');
    }

    it('goes with a flick up', async () => {
      const finger = await shown();
      await act(async () => {
        finger.begin();
        finger.activate({ translationY: 0, velocityY: 0 });
        finger.update({ translationY: -10, velocityY: -900 });
        finger.end({ translationY: -10, velocityY: -900 });
      });
      await pass(tokens.motion.fast + frameMs);
      expect(screen.queryByText('Saved')).toBeNull();
    });

    // A double tap or a second flick can land while the message is on its way out.
    describe('touched again as it leaves', () => {
      const touch = (finger: Awaited<ReturnType<typeof shown>>) =>
        act(async () => {
          finger.begin();
          finger.fail();
        });

      it('still goes after a flick', async () => {
        const finger = await shown();
        await act(async () => {
          finger.begin();
          finger.activate({ translationY: 0, velocityY: 0 });
          finger.update({ translationY: -10, velocityY: -900 });
          finger.end({ translationY: -10, velocityY: -900 });
        });
        await pass(frameMs * 2);
        await touch(createGestureController('toast-pull'));
        await pass(tokens.motion.fast);
        expect(screen.queryByText('Saved')).toBeNull();
      });

      it('still goes after OK', async () => {
        const finger = await shown(true);
        await fireEvent.press(screen.getByRole('button', { name: 'OK' }));
        await pass(frameMs * 2);
        await touch(finger);
        await pass(tokens.motion.fast);
        expect(screen.queryByText('Saved')).toBeNull();
      });

      it('still goes when its time is up', async () => {
        const finger = await shown();
        // Tiny steps up to the first frame in which it starts to fade.
        while (opacityOf(screen.getByTestId('toast')) === 1) await pass(frameMs);
        await touch(finger);
        await pass(tokens.motion.fast);
        expect(screen.queryByText('Saved')).toBeNull();
      });

      it('gives a new message its full time', async () => {
        await shown(true);
        await fireEvent.press(screen.getByRole('button', { name: 'OK' }));
        await pass(frameMs * 2);
        await say('Saved');
        await pass(60_000);
        expect(opacityOf(screen.getByTestId('toast'))).toBe(1);
      });
    });

    it('waits while it is held, and settles back when it is let go of', async () => {
      const finger = await shown();
      await act(async () => {
        finger.begin();
        finger.activate({ translationY: 0, velocityY: 0 });
        finger.update({ translationY: 20, velocityY: 0 });
      });
      await pass(60_000);
      expect(screen.getByText('Saved')).toBeOnTheScreen();

      await act(async () => finger.end({ translationY: 20, velocityY: 0 }));
      await settle();
      expect(translateYOf(screen.getByTestId('toast'))).toBeCloseTo(0, 1);
      await pass(tokens.motion.toast + tokens.motion.slow * 2);
      expect(screen.queryByText('Saved')).toBeNull();
    });
  });

  it('slides and fades in', async () => {
    await renderUi(
      <ToastProvider>
        <Trigger text="Saved" />
      </ToastProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Say Saved' }));
    const toast = screen.getByTestId('toast');
    expect(opacityOf(toast)).toBeLessThan(1);

    await settle();
    expect(opacityOf(toast)).toBeCloseTo(1, 5);
    expect(translateYOf(toast)).toBeCloseTo(0, 1);
  });

  it('appears at once with reduce motion on', async () => {
    mockReducedMotion = true;
    await renderUi(
      <ToastProvider>
        <Trigger text="Saved" />
      </ToastProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Say Saved' }));
    await nextFrame();
    expect(opacityOf(screen.getByTestId('toast'))).toBe(1);
    expect(translateYOf(screen.getByTestId('toast'))).toBe(0);
  });

  it('replaces a toast that is still showing and restarts the clock', async () => {
    function Two() {
      const toast = useToast();
      return (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel="First" onPress={() => toast.show('First message')}>
            <RNText>1</RNText>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Second" onPress={() => toast.show('Second message')}>
            <RNText>2</RNText>
          </Pressable>
        </>
      );
    }
    await renderUi(
      <ToastProvider>
        <Two />
      </ToastProvider>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'First' }));
    await act(async () => {
      jest.advanceTimersByTime(tokens.motion.toast - tokens.motion.base);
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Second' }));

    expect(screen.queryByText('First message')).toBeNull();
    expect(screen.getByText('Second message')).toBeOnTheScreen();

    // The first toast's clock would have run out by now; the second one's has not.
    await act(async () => {
      jest.advanceTimersByTime(tokens.motion.base * 2);
    });
    expect(screen.getByText('Second message')).toBeOnTheScreen();
  });

  it('refuses to be used outside a ToastProvider', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderUi(<Trigger text="Saved" />)).rejects.toThrow(/ToastProvider/);
    error.mockRestore();
  });
});

describe('TagInput', () => {
  function Harness({
    initial = [],
    suggestions = [],
    onChange,
  }: {
    initial?: string[];
    suggestions?: string[];
    onChange?: (next: string[]) => void;
  }) {
    const [tags, setTags] = useState(initial);
    return (
      <TagInput
        label="Allergies"
        value={tags}
        suggestions={suggestions}
        onChange={(next) => {
          setTags(next);
          onChange?.(next);
        }}
      />
    );
  }

  it('adds a tag when the field is submitted, and clears the field', async () => {
    const onChange = jest.fn();
    const user = userEvent.setup();
    await renderUi(<Harness onChange={onChange} />);

    await user.type(screen.getByLabelText('Allergies'), 'Peanuts', { submitEditing: true });

    expect(onChange).toHaveBeenLastCalledWith(['Peanuts']);
    expect(screen.getByText('Peanuts')).toBeOnTheScreen();
    expect(screen.getByLabelText('Allergies')).toHaveDisplayValue('');
  });

  it('tells onDraftChange what is typed, and "" once it is added', async () => {
    const onDraftChange = jest.fn();
    await renderUi(<TagInput label="Allergies" value={[]} suggestions={[]} onChange={() => undefined} onDraftChange={onDraftChange} />);

    await fireEvent.changeText(screen.getByLabelText('Allergies'), 'Pea');
    expect(onDraftChange).toHaveBeenLastCalledWith('Pea');
    await fireEvent.changeText(screen.getByLabelText('Allergies'), 'Peanuts');
    expect(onDraftChange).toHaveBeenLastCalledWith('Peanuts');

    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));

    expect(onDraftChange).toHaveBeenLastCalledWith('');
  });

  it('can start with a word that was typed before and not added, which Add then adds', async () => {
    const onChange = jest.fn();
    await renderUi(<TagInput label="Allergies" value={['Dust']} suggestions={[]} initialDraft="Peanuts" onChange={onChange} />);

    expect(screen.getByLabelText('Allergies')).toHaveDisplayValue('Peanuts');
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));

    expect(onChange).toHaveBeenLastCalledWith(['Dust', 'Peanuts']);
    expect(screen.getByLabelText('Allergies')).toHaveDisplayValue('');
  });

  it('shows a tag and a quick pick by its label, finds one by either name, and keeps the stored word', async () => {
    const onChange = jest.fn();
    const labelOf = (stored: string) => (stored === 'Dust' ? 'धूल' : stored);
    const tags = (value: string[]) => (
      <ThemeProvider>
        <TagInput label="Allergies" value={value} suggestions={['Dust', 'Sulfa']} labelOf={labelOf} onChange={onChange} />
      </ThemeProvider>
    );
    const view = await render(tags([]));

    await fireEvent.changeText(screen.getByLabelText('Allergies'), 'धू');
    expect(screen.queryByRole('button', { name: 'Sulfa' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'धूल' }));
    expect(onChange).toHaveBeenLastCalledWith(['Dust']);

    await view.rerender(tags(['Dust']));
    expect(screen.getByRole('button', { name: 'Remove धूल' })).toBeOnTheScreen();
  });

  it('works without onDraftChange', async () => {
    await renderUi(<Harness />);

    await fireEvent.changeText(screen.getByLabelText('Allergies'), 'Peanuts');
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));

    expect(screen.getByText('Peanuts')).toBeOnTheScreen();
  });

  it('ignores a duplicate, whatever its capitals', async () => {
    const onChange = jest.fn();
    const user = userEvent.setup();
    await renderUi(<Harness initial={['Peanuts']} onChange={onChange} />);

    await user.type(screen.getByLabelText('Allergies'), '  peANUTS ', { submitEditing: true });

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getAllByText(/peanuts/i)).toHaveLength(1);
    expect(screen.getByLabelText('Allergies')).toHaveDisplayValue('');
  });

  it('ignores an empty entry and trims spaces', async () => {
    const onChange = jest.fn();
    const user = userEvent.setup();
    await renderUi(<Harness onChange={onChange} />);

    await user.type(screen.getByLabelText('Allergies'), '   ', { submitEditing: true });
    expect(onChange).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Allergies'), '  Dust   mites ', { submitEditing: true });
    expect(onChange).toHaveBeenLastCalledWith(['Dust mites']);
  });

  it('adds with the Add button as well, for people who do not know the keyboard key', async () => {
    const onChange = jest.fn();
    const user = userEvent.setup();
    await renderUi(<Harness onChange={onChange} />);

    await user.type(screen.getByLabelText('Allergies'), 'Pollen');
    await user.press(screen.getByRole('button', { name: 'Add' }));

    expect(onChange).toHaveBeenLastCalledWith(['Pollen']);
  });

  it('removes a tag when it is pressed', async () => {
    const onChange = jest.fn();
    const user = userEvent.setup();
    await renderUi(<Harness initial={['Peanuts', 'Pollen']} onChange={onChange} />);

    await user.press(screen.getByRole('button', { name: 'Remove Peanuts' }));

    expect(onChange).toHaveBeenLastCalledWith(['Pollen']);
    expect(screen.queryByText('Peanuts')).toBeNull();
  });

  it('offers suggestions that are not already added, and adds one when pressed', async () => {
    const onChange = jest.fn();
    const user = userEvent.setup();
    await renderUi(
      <Harness initial={['peanuts']} suggestions={['Peanuts', 'Milk', 'Eggs']} onChange={onChange} />,
    );

    expect(screen.queryByRole('button', { name: 'Peanuts' })).toBeNull();
    await user.press(screen.getByRole('button', { name: 'Milk' }));

    expect(onChange).toHaveBeenLastCalledWith(['peanuts', 'Milk']);
    expect(screen.queryByRole('button', { name: 'Milk' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Eggs' })).toBeOnTheScreen();
  });

  it('narrows the suggestions to what has been typed', async () => {
    const user = userEvent.setup();
    await renderUi(<Harness suggestions={['Milk', 'Eggs', 'Mustard']} />);

    await user.type(screen.getByLabelText('Allergies'), 'mu');

    expect(screen.getByRole('button', { name: 'Mustard' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Milk' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Eggs' })).toBeNull();
  });

  it('puts the Add button under the field when text is large, so both have the whole width', async () => {
    const before = Dimensions.get('window');
    await act(async () => Dimensions.set({ window: { ...before, fontScale: 2 } }));
    await renderUi(<Harness />);
    const row = screen.getByLabelText('Allergies').parent!;
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBeUndefined();
    await act(async () => Dimensions.set({ window: before }));
  });

  it('speaks the language of the app where a screen gives no words of its own', async () => {
    await render(
      <LanguageProvider initialLang="Hinglish">
        <ThemeProvider>
          <TagInput value={['Dhool']} suggestions={[]} onChange={jest.fn()} />
        </ThemeProvider>
      </LanguageProvider>,
    );
    expect(screen.getByRole('button', { name: 'Jodein' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Dhool hataein' })).toBeOnTheScreen();
  });

  it('lays out the field and Add button at touch size', async () => {
    await renderUi(<Harness />);
    expect(screen.getByLabelText('Allergies')).toHaveStyle({ minHeight: tokens.touch });
    expect(screen.getByRole('button', { name: 'Add' })).toHaveStyle({ minHeight: tokens.touch });
  });
});

describe('faces', () => {
  it('covers child, adult and elder', () => {
    const groups = new Set(FACES.map((face) => face.ageGroup));
    expect(groups).toEqual(new Set(['child', 'adult', 'elder']));
    for (const group of ['child', 'adult', 'elder'] as const) {
      expect(FACES.filter((face) => face.ageGroup === group).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('covers a boy, girl, man, woman, grandfather and grandmother', () => {
    const labels = FACES.map((face) => face.label).join(' | ');
    for (const who of ['boy', 'girl', 'man', 'woman', 'grandfather', 'grandmother']) {
      expect(labels).toMatch(new RegExp(`\\b${who}\\b`));
    }
  });

  it('gives every face its own plain-words label', () => {
    const labels = FACES.map((face) => face.label);
    expect(new Set(labels).size).toBe(FACES.length);
    for (const label of labels) expect(label.length).toBeGreaterThan(3);
  });

  it('varies skin from light wheatish to deep brown', () => {
    const skins = FACES.map((face) => face.skin);
    expect(new Set(skins).size).toBeGreaterThanOrEqual(6);
    // Lighter skin has higher contrast against black; the spread must be wide.
    const against = skins.map((skin) => contrastRatio(skin, '#000000'));
    expect(Math.max(...against) - Math.min(...against)).toBeGreaterThan(5);
  });

  it('varies hair, and includes the styles Indian families will look for', () => {
    const styles = new Set(FACES.map((face) => face.hairStyle));
    for (const style of ['short', 'long', 'plait', 'bun', 'bald-fringe', 'turban']) {
      expect(styles).toContain(style);
    }
    const elderHair = FACES.filter((face) => face.ageGroup === 'elder').map((face) => face.hair);
    expect(new Set(elderHair).size).toBeGreaterThanOrEqual(2);
  });

  it('includes bindi, glasses, beard, moustache, dupatta, saree border, turban and school collar', () => {
    const accessories = new Set(FACES.flatMap((face) => face.accessories));
    for (const accessory of ['bindi', 'glasses', 'beard', 'moustache', 'dupatta', 'saree', 'school-collar']) {
      expect(accessories).toContain(accessory);
    }
    expect(FACES.filter((face) => face.hairStyle === 'turban')).toHaveLength(1);
    expect(FACES.filter((face) => face.accessories.includes('school-collar'))).toHaveLength(1);
  });

  it('keeps every colour as a six-digit hex in the face data', () => {
    for (const face of FACES) {
      for (const colour of [face.skin, face.hair, face.clothes, face.trim]) {
        expect(colour).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  });

  it('wraps a face number that is out of range', () => {
    expect(faceLabel(FACES.length + 2)).toBe(faceLabel(2));
    expect(faceLabel(-1)).toBe(faceLabel(FACES.length - 1));
  });

  it.each([40, 80, 120])('scales cleanly to %i dp', async (size) => {
    await render(<FaceAvatar face={0} size={size} />);
    const avatar = screen.getByTestId('face-avatar', { includeHiddenElements: true });
    expect(avatar).toHaveStyle({ width: size, height: size });
  });

  it('draws every face without needing a theme', async () => {
    await render(
      <>
        {FACES.map((_, index) => (
          <FaceAvatar key={index} face={index} size={64} label={faceLabel(index)} />
        ))}
      </>,
    );
    expect(screen.getAllByRole('image')).toHaveLength(FACES.length);
  });
});

describe('design-system rules', () => {
  const uiDir = join(__dirname, '../../src/ui');
  const sources = readdirSync(uiDir)
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => ({ file, text: readFileSync(join(uiDir, file), 'utf8') }));
  const signIn = { file: 'app/sign-in.tsx', text: readFileSync(join(__dirname, '../../app/sign-in.tsx'), 'utf8') };
  // The member editor's pieces live beside the kit; every one of them is checked too.
  const memberDir = join(__dirname, '../../src/member');
  const memberFiles = readdirSync(memberDir)
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => ({ file: `src/member/${file}`, text: readFileSync(join(memberDir, file), 'utf8') }));
  // So are the sections of the member dashboard, in their own folder.
  const dashboardDir = join(__dirname, '../../src/member/dashboard');
  const dashboardFiles = readdirSync(dashboardDir)
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => ({ file: `src/member/dashboard/${file}`, text: readFileSync(join(dashboardDir, file), 'utf8') }));
  // And the sections of the care chat.
  const chatDir = join(__dirname, '../../src/chat');
  const chatFiles = readdirSync(chatDir)
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => ({ file: `src/chat/${file}`, text: readFileSync(join(chatDir, file), 'utf8') }));
  // The result screen's sections, and the emergency actions it offers.
  const resultDir = join(__dirname, '../../src/result');
  const resultFiles = readdirSync(resultDir)
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => ({ file: `src/result/${file}`, text: readFileSync(join(resultDir, file), 'utf8') }));
  // History's sections, and the doctor export it offers.
  const historyDir = join(__dirname, '../../src/history');
  const historyFiles = readdirSync(historyDir)
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => ({ file: `src/history/${file}`, text: readFileSync(join(historyDir, file), 'utf8') }));
  // And Settings' sections.
  const settingsDir = join(__dirname, '../../src/settings');
  const settingsFiles = readdirSync(settingsDir)
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => ({ file: `src/settings/${file}`, text: readFileSync(join(settingsDir, file), 'utf8') }));
  // The prescriptions form and its photos.
  const prescriptionDir = join(__dirname, '../../src/prescriptions');
  const prescriptionFiles = readdirSync(prescriptionDir)
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => ({ file: `src/prescriptions/${file}`, text: readFileSync(join(prescriptionDir, file), 'utf8') }));
  const exportDir = join(__dirname, '../../src/export');
  const exportFiles = readdirSync(exportDir)
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => ({ file: `src/export/${file}`, text: readFileSync(join(exportDir, file), 'utf8') }));
  // The one file that is a printed page rather than app UI. Its own small style sheet is plain
  // black on white so it prints well in any theme, so it is excused from the raw-colour rule below
  // (and only that rule), and the test after that one holds it to print neutrals.
  const PRINTED_PAGE = 'src/export/pdf.ts';
  // The tab screens, the member editor, the member dashboard, the care chat, the
  // result, History and Settings are built from the kit too, so the same rules apply to them.
  const screenFiles = [
    'app/(tabs)/_layout.tsx',
    'app/(tabs)/home.tsx',
    'app/(tabs)/family.tsx',
    'app/(tabs)/chat.tsx',
    'app/(tabs)/history.tsx',
    'app/(tabs)/settings.tsx',
    'app/member/edit.tsx',
    'app/member/[id].tsx',
    'app/prescription/new.tsx',
    'app/chat/[memberId].tsx',
    'app/result/[checkinId].tsx',
    'src/actions/emergency.ts',
    'src/theme/ThemeProvider.tsx',
    'src/theme/ThemeSync.tsx',
  ]
    .map((file) => ({ file, text: readFileSync(join(__dirname, '../..', file), 'utf8') }))
    .concat(memberFiles, dashboardFiles, chatFiles, resultFiles, historyFiles, settingsFiles, exportFiles, prescriptionFiles);

  it('checks every file of the member editor', () => {
    expect(memberFiles.map((f) => f.file)).toEqual(
      expect.arrayContaining([
        'src/member/BasicsStep.tsx',
        'src/member/HealthStep.tsx',
        'src/member/MemberEditor.tsx',
        'src/member/ParentPicker.tsx',
        'src/member/StepDots.tsx',
        'src/member/StepPager.tsx',
      ]),
    );
  });

  it('checks every file of the member dashboard', () => {
    expect(dashboardFiles.map((f) => f.file)).toEqual(
      expect.arrayContaining([
        'src/member/dashboard/CareChatHero.tsx',
        'src/member/dashboard/CheckinList.tsx',
        'src/member/dashboard/DashboardHeader.tsx',
        'src/member/dashboard/FamilyHistoryBanner.tsx',
        'src/member/dashboard/HealthGlance.tsx',
        'src/member/dashboard/MemberDashboard.tsx',
        'src/member/dashboard/familyHistory.ts',
        'src/member/dashboard/format.ts',
        'src/member/dashboard/loadDashboard.ts',
      ]),
    );
  });

  it('checks every file of the care chat', () => {
    expect(chatFiles.map((f) => f.file)).toEqual(
      expect.arrayContaining([
        'src/chat/AnswerButtons.tsx',
        'src/chat/CareChatScreen.tsx',
        'src/chat/ChatHeader.tsx',
        'src/chat/ChatNotice.tsx',
        'src/chat/ChatThread.tsx',
        'src/chat/Composer.tsx',
        'src/chat/FinishedCard.tsx',
        'src/chat/KindNotice.tsx',
        'src/chat/ResumePrompt.tsx',
        'src/chat/careSession.ts',
        'src/chat/chatCopy.ts',
        'src/chat/useCareChat.ts',
      ]),
    );
  });

  it('checks every file of the result screen', () => {
    expect(resultFiles.map((f) => f.file)).toEqual(
      expect.arrayContaining([
        'src/result/RedActions.tsx',
        'src/result/ResultCards.tsx',
        'src/result/ResultHeader.tsx',
        'src/result/ResultProblem.tsx',
        'src/result/ResultScreen.tsx',
        'src/result/ResultView.tsx',
        'src/result/loadResult.ts',
        'src/result/resultCopy.ts',
        'src/result/resultSections.ts',
      ]),
    );
  });

  it('checks every file of History and the doctor export', () => {
    expect(historyFiles.map((f) => f.file)).toEqual(
      expect.arrayContaining([
        'src/history/ColourFilter.tsx',
        'src/history/FaceChip.tsx',
        'src/history/HistoryRow.tsx',
        'src/history/HistoryScreen.tsx',
        'src/history/MemberFilter.tsx',
        'src/history/filters.ts',
        'src/history/historyCopy.ts',
        'src/history/loadHistory.ts',
      ]),
    );
    expect(exportFiles.map((f) => f.file)).toEqual(
      expect.arrayContaining(['src/export/exportMemberReport.ts', 'src/export/reportFiles.ts', PRINTED_PAGE]),
    );
  });

  it('checks every file of the prescriptions form', () => {
    expect(prescriptionFiles.map((f) => f.file)).toEqual(
      expect.arrayContaining([
        'src/prescriptions/PrescriptionForm.tsx',
        'src/prescriptions/photos.ts',
        'src/prescriptions/prescriptionCopy.ts',
        'src/prescriptions/visitDate.ts',
      ]),
    );
  });

  it('checks every file of Settings', () => {
    expect(settingsFiles.map((f) => f.file)).toEqual(
      expect.arrayContaining([
        'src/settings/AboutSection.tsx',
        'src/settings/AppearanceSection.tsx',
        'src/settings/ChoiceRow.tsx',
        'src/settings/ConfirmSheet.tsx',
        'src/settings/EasyReadingSection.tsx',
        'src/settings/LanguageSection.tsx',
        'src/settings/Section.tsx',
        'src/settings/SettingsScreen.tsx',
        'src/settings/SignOutSection.tsx',
        'src/settings/SwitchRow.tsx',
        'src/settings/settingsCopy.ts',
      ]),
    );
  });

  it('has the kit files', () => {
    expect(sources.map((s) => s.file).sort()).toEqual(
      expect.arrayContaining([
        'Bubble.tsx',
        'Button.tsx',
        'Card.tsx',
        'Chip.tsx',
        'FaceAvatar.tsx',
        'FaceTile.tsx',
        'ProgressLine.tsx',
        'Rise.tsx',
        'Screen.tsx',
        'Sheet.tsx',
        'TabBar.tsx',
        'TagInput.tsx',
        'Text.tsx',
        'Toast.tsx',
        'faces.ts',
        'useFocusLoad.ts',
      ]),
    );
  });

  it('keeps raw hex colours out of every component; only faces.ts may hold illustration colours', () => {
    for (const { file, text } of sources) {
      if (file === 'faces.ts') continue;
      expect({ file, hex: text.match(/#[0-9a-fA-F]{3,8}\b/g) }).toEqual({ file, hex: null });
    }
    for (const { file, text } of screenFiles) {
      if (file === PRINTED_PAGE) continue;
      expect({ file, hex: text.match(/#[0-9a-fA-F]{3,8}\b/g) }).toEqual({ file, hex: null });
    }
    const faces = sources.find((s) => s.file === 'faces.ts')!.text;
    expect(faces.split('\n')[0]).toMatch(/illustration/i);
  });

  it('holds the printed page to black, white and one dark grey: nothing from the app palette', () => {
    const printed = exportFiles.find((f) => f.file === PRINTED_PAGE)!.text;
    const hexes = (printed.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).map((hex) => hex.toLowerCase());

    expect(Array.from(new Set(hexes)).sort()).toEqual(['#000', '#333', '#fff']);
    for (const palette of Object.values(tokens.color)) {
      for (const colour of Object.values(palette)) expect(hexes).not.toContain(colour.toLowerCase());
    }
  });

  it('takes sizes, radii, widths, opacities and durations from the tokens', () => {
    const rawStyleNumber = /\b(fontSize|lineHeight|borderRadius|borderWidth|opacity|duration|elevation)\s*:\s*[\d.]/;
    for (const { file, text } of [...sources, signIn, ...screenFiles]) {
      expect({ file, hit: text.match(rawStyleNumber)?.[0] }).toEqual({ file, hit: undefined });
    }
  });

  it('never switches off the phone font size setting', () => {
    for (const { file, text } of [...sources, ...screenFiles]) {
      expect({ file, off: /allowFontScaling=\{\s*false\s*\}/.test(text) }).toEqual({ file, off: false });
    }
  });
});
