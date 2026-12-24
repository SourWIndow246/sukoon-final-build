// The family tree on its own page, and the canvas under a finger: moving, pinching, tapping the
// smallest leaves, and staying quick with a very large family.

import { StyleSheet, Text as NativeText } from 'react-native';
import { getAnimatedStyle } from 'react-native-reanimated';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { createGestureController } from 'react-native-gesture-handler/jest-utils';

import FamilyTreeRoute from '../../app/family-tree';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import * as haptics from '../../src/ui/haptics';
import { member } from '../db/fixtures';
import { family } from '../family/banyan/families';
import { closeDb, freshDb } from './currentDb';
import { renderScreens } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
let mockReduced = false;
jest.mock('../../src/ui/useReduceMotion', () => ({ useReduceMotion: () => mockReduced }));

let db: OpenDb;

function Before() {
  const router = useRouter();
  return <NativeText onPress={() => router.push('/family-tree?focus=papa&trace=Sugar')}>Go to the tree</NativeText>;
}
/** Saves a child of the person it was opened for and goes back, as the real form does. */
function EditorStandIn() {
  const router = useRouter();
  const { relativeOf } = useLocalSearchParams<{ relativeOf: string }>();
  return (
    <NativeText
      onPress={async () => {
        await saveMember(db, member({ id: 'new', name: 'Mira', relation: 'Child', age: 1, parentIds: [relativeOf] }));
        router.back();
      }}
    >
      Save Mira
    </NativeText>
  );
}
const routes = { 'member/edit': EditorStandIn, index: Before, 'family-tree': FamilyTreeRoute, 'member/[id]': () => <NativeText>Page</NativeText> };

async function seed() {
  await saveMember(db, member({ id: 'dada', name: 'Dada', relation: 'Dada', age: 78, conditions: ['Sugar'] }));
  await saveMember(db, member({ id: 'dadi', name: 'Dadi', relation: 'Dadi', age: 74, partnerIds: ['dada'] }));
  await saveMember(db, member({ id: 'papa', name: 'Papa', relation: 'Papa', age: 50, parentIds: ['dada', 'dadi'] }));
  await saveMember(db, member({ id: 'me', name: 'Asha', relation: 'Self', age: 20, parentIds: ['papa'] }));
}

/** 120 people, everyone linked to somebody. */
async function seedMany() {
  for (const [i, p] of family(120, 2).entries()) {
    await saveMember(db, member({ id: p.id, name: `Person ${i}`, age: 90 - Math.floor(i / 2), parentIds: [...p.parentIds] }));
  }
}

const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;

type Place = { x: number; y: number; scale: number };
function place(): Place {
  const { transform } = animatedStyleOf(screen.getByTestId('tree')) as { transform: Record<string, number>[] };
  const all = Object.assign({}, ...transform);
  return { x: all.translateX, y: all.translateY, scale: all.scale };
}

const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

type Pan = { translationX: number; translationY: number; velocityX: number; velocityY: number };
async function drag(by: Partial<Pan>, release: Partial<Pan> = {}) {
  const finger = createGestureController<Pan>('tree-pan');
  const still = { translationX: 0, translationY: 0, velocityX: 0, velocityY: 0 };
  await act(async () => {
    finger.begin();
    finger.activate(still);
    finger.update({ ...still, ...by });
  });
  await wait(20);
  const held = place();
  await act(async () => finger.end({ ...still, ...release }));
  return held;
}

/** The window of the tree as the phone measures it. The panel under it grows and shrinks, so this comes more than once. */
const windowIs = (height: number, width = 360) =>
  fireEvent(screen.getByTestId('tree-window'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height } } });

/** The middle of a person's place in the window, and its top. */
function whereIs(id: string) {
  const { x, y, scale } = place();
  const spot = StyleSheet.flatten(screen.getByTestId(`tree-place-${id}`).props.style) as { left: number; top: number; width: number };
  return { x: (spot.left + spot.width / 2) * scale + x, top: spot.top * scale + y };
}

async function open(url = '/family-tree') {
  await renderScreens(routes, url);
  await screen.findByTestId('tree-window');
  await windowIs(520);
  await wait(1700); // grown
}

beforeEach(async () => {
  mockReduced = false;
  db = await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('the page of the tree', () => {
  it('has a way back, and opens at the person and the condition it was asked for', async () => {
    await seed();
    await renderScreens(routes, '/');
    await fireEvent.press(await screen.findByText('Go to the tree'));

    expect(await screen.findByText(/^Diabetes is noted for Dada\./)).toBeOnTheScreen();
    expect(screen.getByText('Papa and relatives')).toBeOnTheScreen();
    expect(screen.queryByTestId('sheet-panel')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(screen).toHavePathname('/'));
  });
});

describe('under a finger', () => {
  beforeEach(seed);

  it('follows one to one, and comes back when it is pulled too far', async () => {
    const snap = jest.spyOn(haptics, 'snap');
    await open();
    const before = place();
    const held = await drag({ translationX: 30, translationY: -12 });
    expect(held.x - before.x).toBeCloseTo(30, 1);
    expect(held.y - before.y).toBeCloseTo(-12, 1);
    await wait(600);
    expect(snap).not.toHaveBeenCalled();

    const far = await drag({ translationX: 2000 });
    expect(far.x).toBeLessThan(144 + 360); // it gives, but less and less
    await wait(900);
    expect(place().x).toBeCloseTo(144, 0);
    expect(snap).toHaveBeenCalled();
  });

  it('carries on after a flick, and not with reduce motion', async () => {
    await open();
    let held = await drag({ translationX: -5 }, { velocityX: -600 });
    await wait(900);
    expect(place().x).toBeLessThan(held.x - 30);
    await screen.unmount();

    mockReduced = true;
    await open();
    held = await drag({ translationX: -5 }, { velocityX: -600 });
    await wait(900);
    expect(place().x).toBeCloseTo(held.x, 1);
  });

  it('pinches about the point between the fingers, and never past its limit', async () => {
    await open();
    const before = place();
    const pinch = createGestureController<{ focalX: number; focalY: number; scale: number }>('tree-pinch');
    const at = { focalX: 100, focalY: 200 };
    await act(async () => {
      pinch.begin();
      pinch.activate({ ...at, scale: 1 });
      pinch.update({ ...at, scale: 1.3 });
    });
    await wait(20);
    const after = place();
    expect(after.scale / before.scale).toBeCloseTo(1.3, 3);
    expect((100 - after.x) / after.scale).toBeCloseTo((100 - before.x) / before.scale, 1);
    await act(async () => pinch.update({ ...at, scale: 12 }));
    await act(async () => pinch.end({ ...at, scale: 12 }));
    await wait(600);
    expect(place().scale).toBeCloseTo(2, 2);
  });

  it('gets bigger, smaller and whole with the buttons, and at once with reduce motion', async () => {
    mockReduced = true;
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Show the whole tree' }));
    await wait(20);
    const whole = place();
    await fireEvent.press(screen.getByRole('button', { name: 'Bigger' }));
    await wait(20);
    expect(place().scale).toBeCloseTo(whole.scale * 1.5, 2);
    await fireEvent.press(screen.getByRole('button', { name: 'Smaller' }));
    await wait(20);
    expect(place().scale).toBeCloseTo(whole.scale, 2);
  });

  it('comes in on a double tap where nobody is, and one tap there shows everyone again', async () => {
    await open('/family-tree?focus=papa');
    expect(screen.getByText('Papa and relatives')).toBeOnTheScreen();
    const empty = { nativeEvent: { locationX: 355, locationY: 515 } };
    await fireEvent.press(screen.getByTestId('tree-background', { includeHiddenElements: true }), empty);
    await wait(400);
    expect(screen.queryByText('Papa and relatives')).toBeNull();

    const before = place().scale;
    await fireEvent.press(screen.getByTestId('tree-background', { includeHiddenElements: true }), empty);
    await wait(60);
    await fireEvent.press(screen.getByTestId('tree-background', { includeHiddenElements: true }), empty);
    await wait(600);
    expect(place().scale).not.toBeCloseTo(before, 2);
  });

  it('goes to the person who is tapped, clear of the sheet', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('tree-person-dada'));
    await wait(600);
    const dada = whereIs('dada');
    expect(dada.x).toBeGreaterThan(60);
    expect(dada.x).toBeLessThan(300);
    expect(dada.top).toBeLessThan(520 * 0.4);
    expect(within(await screen.findByTestId('sheet-panel')).getByRole('header', { name: 'Dada' })).toBeOnTheScreen();
  });

  it.each([false, true])('still goes to them when the panel takes some of the window on the way (reduce motion: %s)', async (reduced) => {
    mockReduced = reduced;
    await open();
    await fireEvent.press(screen.getByTestId('tree-person-dada'));
    await wait(16);
    await windowIs(454);
    await wait(700);
    expect(whereIs('dada').top).toBeLessThan(454 * 0.3);
    expect(whereIs('dada').top).toBeGreaterThanOrEqual(0);
  });

  /** How much of the window is empty under the tree: the eldest stand at the foot, near the ground. */
  const emptyUnder = (window: number) => window - whereIs('dada').top;

  it.each([false, true])('comes to rest without empty space once the sheet has gone (reduce motion: %s)', async (reduced) => {
    mockReduced = reduced;
    await open();
    await fireEvent.press(screen.getByTestId('tree-person-dada'));
    await windowIs(454);
    await wait(700);
    const lifted = emptyUnder(454);
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await wait(700);

    expect(emptyUnder(454)).toBeLessThan(lifted - 60);
    expect(emptyUnder(454)).toBeGreaterThan(100); // all of him is still in the window
    expect(screen.getByText('Dada and relatives')).toBeOnTheScreen();
  });

  it('brings a small family back to the middle when everyone is shown again', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('tree-person-dada'));
    await windowIs(454);
    await wait(700);
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await wait(700);
    await drag({ translationX: -120, translationY: 0 });
    await wait(700);
    expect(Math.abs((whereIs('dada').x + whereIs('dadi').x) / 2 - 180)).toBeGreaterThan(30); // moved aside
    await wait(700);
    await fireEvent.press(screen.getByRole('button', { name: 'Show everyone' }));
    await windowIs(520);
    await wait(700);

    expect(Math.abs((whereIs('dada').x + whereIs('dadi').x) / 2 - 180)).toBeLessThan(5);
  });

  it('is a little smaller rather than cut off, when the family nearly fits', async () => {
    await open();
    // The lowest window in which everybody still stands clear of the switch at the size names are read.
    const heightAt = (scale: number) => ((whereIs('dada').top - whereIs('me').top) / place().scale + 180) * scale + 64 + 24;
    await windowIs(heightAt(0.84));
    await wait(700);
    const whole = () => {
      expect(whereIs('me').top).toBeGreaterThanOrEqual(56);
      expect(place().scale).toBeGreaterThanOrEqual(0.79);
      expect(place().scale).toBeLessThan(0.9);
    };
    whole();
    await fireEvent.press(screen.getByTestId('tree-person-dada'));
    await wait(700);
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await wait(700);
    await fireEvent.press(screen.getByRole('button', { name: 'Show everyone' }));
    await wait(700);
    whole();
  });

  it('shows everybody a condition marks, not just some of them, when they fit', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Diabetes' }));
    await windowIs(400);
    await wait(700);
    // Noted for Dada, and in the family of Papa and Asha, who stands at the very top.
    for (const id of ['dada', 'papa', 'me']) {
      expect(whereIs(id).top).toBeGreaterThanOrEqual(50); // under the Tree / List switch
      expect(whereIs(id).top).toBeLessThan(400 - 60);
    }
  });

  it('goes to the person another page asked for, once the window is measured, with no sheet to stand clear of', async () => {
    await open('/family-tree?focus=dada');
    await wait(600);
    expect(whereIs('dada').top).toBeGreaterThan(520 * 0.3);
    expect(whereIs('dada').top).toBeLessThan(520 - 100);
  });

  it('opens at a relative just added, not at the person they were added beside', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('tree-person-me'));
    await wait(900);
    await fireEvent.press(screen.getByRole('button', { name: 'Add for Asha: Child' }));
    await fireEvent.press(await screen.findByText('Save Mira'));
    await screen.findByTestId('tree-person-new');
    await windowIs(520);
    await wait(1700);
    expect(whereIs('new').top).toBeGreaterThanOrEqual(60); // clear of the Tree / List switch
    expect(whereIs('new').top).toBeLessThan(350);
    expect(screen.queryByText('Asha and relatives')).toBeNull();
  });

  it('stays where a finger has put it when the window changes size', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('tree-person-dada'));
    await wait(700);
    await drag({ translationX: 20, translationY: 30 });
    await wait(700);
    const before = place();
    await windowIs(500);
    await wait(700);
    expect(place().x).toBeCloseTo(before.x, 0);
    expect(place().y).toBeCloseTo(before.y, 0);
  });
});

describe('a very large family', () => {
  beforeEach(seedMany);

  it('goes to who a condition is noted for, though its sentence makes the window smaller', async () => {
    const people = family(120, 2);
    const last = people.map((p, i) => ({ p, i })).filter(({ p }) => p.parentIds.length > 0).pop() as { p: (typeof people)[number]; i: number };
    await saveMember(db, member({ id: last.p.id, name: 'Far away', age: 8, parentIds: [...last.p.parentIds], conditions: ['Sugar'] }));
    await open();
    expect(screen.queryByTestId(`tree-person-${last.p.id}`)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Diabetes' }));
    await wait(16);
    await windowIs(454);
    await wait(700);
    const spot = whereIs(last.p.id);
    expect(spot.x).toBeGreaterThan(0);
    expect(spot.x).toBeLessThan(360);
    expect(spot.top).toBeGreaterThan(-20);
    expect(spot.top).toBeLessThan(400);
  });

  it('has only the people near the window, and does not draw again while it moves a little', async () => {
    await open();
    const people = screen.getAllByTestId(/^tree-person-/);
    expect(people.length).toBeGreaterThan(1);
    expect(people.length).toBeLessThan(40);
    const plates = screen.getAllByText(/^Person /).length;
    await drag({ translationX: -4 });
    expect(screen.getAllByText(/^Person /)).toHaveLength(plates);
    expect(screen.getAllByTestId('tree-square', { includeHiddenElements: true }).length).toBeLessThan(40);
  });

  it('draws only leaves when the whole of it is shown, and a leaf can still be tapped', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Show the whole tree' }));
    await wait(600);
    expect(place().scale).toBeLessThan(0.1);
    expect(screen.queryAllByTestId(/^tree-person-/)).toHaveLength(0);

    await fireEvent.press(screen.getByTestId('tree-background', { includeHiddenElements: true }), { nativeEvent: { locationX: 180, locationY: 290 } });
    await wait(400);
    expect(await screen.findByTestId('sheet-panel')).toBeOnTheScreen();
    await wait(600);
    expect(place().scale).toBeGreaterThanOrEqual(0.89);
  });
});
