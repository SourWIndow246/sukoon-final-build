// The dashboard's sections rise in one after another, and just appear with reduce motion on.
// Rendered without a database: the sections only need their data. Motion runs on Reanimated's
// real engine under fake timers, as in the kit tests.

import { act, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { MemberDashboard } from '../../src/member/dashboard/MemberDashboard';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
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
const opacityOf = (element: unknown) => animatedStyleOf(element).opacity as number;
const translateYOf = (element: unknown) =>
  (animatedStyleOf(element).transform as { translateY: number }[])[0].translateY;

const frameMs = 16;
const SETTLE_MS = tokens.motion.slow * 4;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

const papa = member({ id: 'papa', name: 'Papa', age: 62, relation: 'Father' });
const data = {
  status: 'found' as const,
  member: papa,
  familyHistory: [{ condition: 'diabetes', relative: 'Dadi' }],
  checkins: [],
  prescriptions: [],
};

// Top to bottom, as they sit on the page.
const SECTIONS = [
  'section-header',
  'section-hero',
  'section-family-history',
  'section-glance',
  'section-records',
  'section-checkins',
];

function renderDashboard() {
  return render(
    <ThemeProvider>
      <MemberDashboard data={data} refreshFailed={false} refreshing={false} onRetry={jest.fn()} onBack={jest.fn()} />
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

describe('Dashboard motion', () => {
  it('has every section, hidden and 16 dp low until it rises', async () => {
    await renderDashboard();

    for (const id of SECTIONS) {
      const section = screen.getByTestId(id);
      expect(opacityOf(section)).toBe(0);
      expect(translateYOf(section)).toBe(tokens.space[3]);
    }
  });

  it('starts each section after the one above it', async () => {
    await renderDashboard();
    const [header, hero, history, glance, records, checkins] = SECTIONS.map((id) => screen.getByTestId(id));

    // Part-way through the first gap only the header has begun.
    await advance(tokens.motion.stagger / 2 + frameMs);
    expect(opacityOf(header)).toBeGreaterThan(0);
    expect(opacityOf(hero)).toBe(0);

    // Each further gap lets the next one start.
    await advance(tokens.motion.stagger);
    expect(opacityOf(hero)).toBeGreaterThan(0);
    expect(opacityOf(history)).toBe(0);
    await advance(tokens.motion.stagger);
    expect(opacityOf(history)).toBeGreaterThan(0);
    expect(opacityOf(glance)).toBe(0);
    await advance(tokens.motion.stagger);
    expect(opacityOf(glance)).toBeGreaterThan(0);
    expect(opacityOf(records)).toBe(0);
    await advance(tokens.motion.stagger);
    expect(opacityOf(records)).toBeGreaterThan(0);
    expect(opacityOf(checkins)).toBe(0);
    await advance(tokens.motion.stagger);
    expect(opacityOf(checkins)).toBeGreaterThan(0);
  });

  it('ends with every section in place', async () => {
    await renderDashboard();

    await advance(SETTLE_MS);

    for (const id of SECTIONS) {
      const section = screen.getByTestId(id);
      expect(opacityOf(section)).toBeCloseTo(1, 2);
      expect(translateYOf(section)).toBeCloseTo(0, 1);
    }
  });

  it('puts every section in place at once with reduce motion on', async () => {
    mockReducedMotion = true;
    await renderDashboard();

    await advance(frameMs);

    for (const id of SECTIONS) {
      const section = screen.getByTestId(id);
      expect(opacityOf(section)).toBe(1);
      expect(translateYOf(section)).toBe(0);
    }
  });
});
