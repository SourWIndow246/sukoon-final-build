// The small pieces of motion that say what the app is doing: the dots while Sukoon writes, the ring
// while the microphone listens, the heartbeat under the name, and the shake for a field whose answer
// was not taken. Each one also has to hold still when the phone asks for less motion.

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Animated, { getAnimatedStyle, useAnimatedStyle } from 'react-native-reanimated';

import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { ListeningRing } from '../../src/ui/ListeningRing';
import { useDrawIn, useShake } from '../../src/ui/motion';
import { TypingDots } from '../../src/ui/TypingDots';
import { Wordmark } from '../../src/ui/Wordmark';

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
const transformOf = (element: unknown, key: string): number => {
  const steps = (animatedStyleOf(element).transform ?? []) as Record<string, number>[];
  return steps.find((step) => key in step)?.[key] ?? 0;
};

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

function themed(children: ReactNode) {
  return <ThemeProvider initialMode="dark">{children}</ThemeProvider>;
}

beforeEach(() => {
  mockReducedMotion = false;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('TypingDots', () => {
  it('says in words that Sukoon is writing', async () => {
    await render(themed(<TypingDots label="Sukoon is writing…" />));

    expect(screen.getByLabelText('Sukoon is writing…')).toBeOnTheScreen();
  });

  it('waits a moment before it shows, so a quick reply never flashes it', async () => {
    await render(themed(<TypingDots label="Sukoon is writing…" />));
    const bubble = screen.getByTestId('typing-dots');

    await advance(tokens.motion.base / 2);
    expect(opacityOf(bubble)).toBe(0);

    await advance(tokens.motion.base + tokens.motion.fast * 2);
    expect(opacityOf(bubble)).toBeCloseTo(1);
  });

  it('lets the dots hop in turn while it waits', async () => {
    await render(themed(<TypingDots label="Sukoon is writing…" />));

    // A tenth of a beat in, the first dot is on its way up and the second has not left yet.
    await advance(tokens.motion.loop / 10);
    expect(transformOf(screen.getByTestId('typing-dots-1'), 'translateY')).toBeLessThan(0);
    expect(transformOf(screen.getByTestId('typing-dots-2'), 'translateY')).toBeCloseTo(0);
  });

  it('shows at once and keeps its dots still with reduce motion', async () => {
    mockReducedMotion = true;
    await render(themed(<TypingDots label="Sukoon is writing…" />));

    expect(opacityOf(screen.getByTestId('typing-dots'))).toBe(1);
    await advance(tokens.motion.loop / 10);
    for (const n of [1, 2, 3]) {
      expect(transformOf(screen.getByTestId(`typing-dots-${n}`), 'translateY')).toBeCloseTo(0);
    }
  });
});

describe('ListeningRing', () => {
  it('spreads out from the button and fades as it goes', async () => {
    await render(themed(<ListeningRing size={tokens.touch} />));
    const ring = screen.getByTestId('listening-ring');
    const startOpacity = opacityOf(ring);

    await advance(tokens.motion.loop / 2);

    expect(transformOf(ring, 'scale')).toBeGreaterThan(1);
    expect(opacityOf(ring)).toBeLessThan(startOpacity);
  });

  it('is not drawn with reduce motion', async () => {
    mockReducedMotion = true;
    await render(themed(<ListeningRing size={tokens.touch} />));

    expect(screen.queryByTestId('listening-ring')).toBeNull();
  });
});

describe('Wordmark', () => {
  it('says the name, with the heartbeat line hidden from screen readers', async () => {
    await render(themed(<Wordmark />));

    expect(screen.getByText('sukoon.')).toBeOnTheScreen();
    expect(screen.getByTestId('wordmark-beat', { includeHiddenElements: true }).props.importantForAccessibility).toBe('no-hide-descendants');
  });
});

function ShakeProbe() {
  const { style, shake } = useShake();
  return (
    <View>
      <Animated.View testID="shaken" style={style} />
      <Text onPress={shake}>Shake</Text>
    </View>
  );
}

describe('useShake', () => {
  it('swings the field to the side and brings it back to rest', async () => {
    await render(<ShakeProbe />);
    const field = screen.getByTestId('shaken', { includeHiddenElements: true });

    await fireEvent.press(screen.getByText('Shake'));
    await advance(tokens.motion.fast / 3);
    expect(Math.abs(transformOf(field, 'translateX'))).toBeGreaterThan(1);

    await advance(tokens.motion.fast * 3);
    expect(transformOf(field, 'translateX')).toBeCloseTo(0);
  });

  it('stays still with reduce motion', async () => {
    mockReducedMotion = true;
    await render(<ShakeProbe />);
    const field = screen.getByTestId('shaken', { includeHiddenElements: true });

    await fireEvent.press(screen.getByText('Shake'));
    await advance(tokens.motion.fast / 3);

    expect(transformOf(field, 'translateX')).toBe(0);
  });
});

// The tree's lines and the wordmark's heartbeat both run on useDrawIn; this probe shows its value
// as an opacity so it can be read.
function DrawProbe() {
  const drawn = useDrawIn(tokens.motion.slow, tokens.motion.base);
  const style = useAnimatedStyle(() => ({ opacity: drawn.value }));
  return <Animated.View testID="drawn" style={style} />;
}

describe('useDrawIn', () => {
  it('waits, then draws from nothing to the whole line', async () => {
    await render(<DrawProbe />);
    const probe = screen.getByTestId('drawn', { includeHiddenElements: true });

    await advance(tokens.motion.base / 2);
    expect(opacityOf(probe)).toBe(0);

    await advance(tokens.motion.base + tokens.motion.slow);
    expect(opacityOf(probe)).toBeCloseTo(1);
  });

  it('is whole from the start with reduce motion', async () => {
    mockReducedMotion = true;
    await render(<DrawProbe />);

    expect(opacityOf(screen.getByTestId('drawn', { includeHiddenElements: true }))).toBe(1);
  });
});
