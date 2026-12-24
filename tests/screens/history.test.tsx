// History ("Your health story."): the real tab under the real tab layout, with real expo-router
// navigation and a real in-memory database. The result and chat are stand-ins, so the
// tests check where a tap sent the user. Print and share are native, so they are mocks.

import { Dimensions, Text as NativeText } from 'react-native';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router, useLocalSearchParams, useRouter } from 'expo-router';
import { testRouter } from 'expo-router/testing-library';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { finishCheckin, addMessage, setComplaint, setDoctorFeedback, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { formatDate, formatTime } from '../../src/domain/dateText';
import type { Light } from '../../src/domain/types';
import { HISTORY_PAGE } from '../../src/history/loadHistory';
import { tokens } from '../../src/theme/tokens';
import { member, suggestion } from '../db/fixtures';
import { makeReportFile, resetFiles } from '../export/fakeFileSystem';
import { closeDb, freshDb } from './currentDb';
import { layoutIn, renderScreens, tabRoutes } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
jest.mock('expo-print', () => ({ printToFileAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);

const printToFile = Print.printToFileAsync as jest.Mock;
const share = Sharing.shareAsync as jest.Mock;

const HIDDEN = { includeHiddenElements: true } as const;

let db: OpenDb;

const DAY = 24 * 60 * 60 * 1000;
const dayAt = (days: number) => new Date(Date.now() - days * DAY);

/**
 * A check-in that began `days` ago. With a light it is finished; without one it is left open.
 * The id is predictable: c-<member>-<days>.
 */
async function checkin(memberId: string, days: number, light: Light | null, practice = false): Promise<string> {
  const id = `c-${memberId}-${days}`;
  const deps = { newId: () => id, now: () => dayAt(days).toISOString() };
  await startCheckin(db, memberId, practice, deps);
  await addMessage(db, id, { role: 'assistant', text: `Question for ${id}` }, { ...deps, newId: () => `m-${id}-1` });
  await addMessage(db, id, { role: 'user', text: `Answer for ${id}` }, { ...deps, newId: () => `m-${id}-2` });
  if (light !== null) await finishCheckin(db, id, suggestion(light, { practice }), deps);
  return id;
}

/** `count` finished check-ins for one person, one a day, the newest `first` days old. */
async function manyFor(memberId: string, count: number, first = 1) {
  for (let days = first; days < first + count; days++) await checkin(memberId, days, 'green');
}

// The stand-ins show what they were opened with, so a test can see it arrived whole.
function ResultStandIn() {
  const { checkinId, from } = useLocalSearchParams<{ checkinId: string; from?: string }>();
  const router = useRouter();
  return (
    <>
      <NativeText>{`Result for ${checkinId}`}</NativeText>
      <NativeText>{`From ${from}`}</NativeText>
      <NativeText accessibilityRole="button" onPress={() => router.push('/(tabs)/history?memberId=papa&at=2')}>
        A link to Papa's history
      </NativeText>
    </>
  );
}
function ChatStandIn() {
  const { memberId, checkin } = useLocalSearchParams<{ memberId: string; checkin?: string }>();
  return <NativeText>{`Chat for ${memberId}, check-in ${checkin}`}</NativeText>;
}

const FamilyStandIn = () => <NativeText>The Family tab</NativeText>;

const routes = {
  ...tabRoutes,
  '(tabs)/family': FamilyStandIn,
  'result/[checkinId]': ResultStandIn,
  'chat/[memberId]': ChatStandIn,
};

async function openHistory(url = '/history') {
  const view = await renderScreens(routes, url);
  await screen.findByRole('header', { name: 'Your health story.' });
  return view;
}

/** What each row says to a screen reader, top to bottom. */
const rowLabels = () => screen.queryAllByTestId('history-row').map((row) => row.props.accessibilityLabel as string);

beforeEach(async () => {
  db = await freshDb();
  await saveMember(db, member({ id: 'papa', name: 'Papa', face: 2, createdAt: '2026-01-01T00:00:00.000Z' }));
  await saveMember(db, member({ id: 'dadi', name: 'Dadi', face: 7, createdAt: '2026-01-02T00:00:00.000Z' }));
  resetFiles();
  printToFile.mockReset().mockImplementation(async () => makeReportFile());
  share.mockReset().mockResolvedValue(undefined);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('History: the list', () => {
  it('is titled "Your health story." and says so plainly when there is nothing yet', async () => {
    await openHistory();

    expect(await screen.findByText('No check-ins yet.')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'History' })).toBeSelected();
    expect(screen.queryByRole('button', { name: 'Unlock full history' })).not.toBeOnTheScreen();
  });

  it('lists every check-in, newest first, with the person, how it went, the date and how long ago', async () => {
    await checkin('papa', 20, 'green');
    await checkin('dadi', 3, 'red');
    await checkin('papa', 1, 'yellow');

    await openHistory();
    await screen.findAllByTestId('history-row');

    expect(rowLabels()).toEqual([
      `Papa, Watch closely, ${formatDate(dayAt(1))}, ${formatTime(dayAt(1))}, yesterday, AI check-in`,
      `Dadi, Urgent, ${formatDate(dayAt(3))}, ${formatTime(dayAt(3))}, 3 days ago, AI check-in`,
      `Papa, Care at home, ${formatDate(dayAt(20))}, ${formatTime(dayAt(20))}, 20 days ago, AI check-in`,
    ]);
  });

  it('shows the face, name, what was wrong and the time in each row, and the light as a lamp with its word', async () => {
    const id = await checkin('dadi', 3, 'red');
    await setComplaint(db, id, 'Her chest hurts');
    await openHistory();

    const row = (await screen.findAllByTestId('history-row'))[0];
    expect(within(row).getByText('Dadi')).toBeOnTheScreen();
    expect(within(row).getByText('Her chest hurts')).toBeOnTheScreen();
    expect(within(row).getByText(`${formatTime(dayAt(3))} · AI`)).toBeOnTheScreen();
    expect(within(row).getByText('Urgent')).toBeOnTheScreen();
    expect(within(row).getByTestId('leaf-avatar', HIDDEN)).toBeOnTheScreen();
    expect(within(row).getByTestId('light-badge-red', HIDDEN)).toBeOnTheScreen();
    expect(row.props.accessibilityLabel).toMatch(/^Dadi, Urgent, Her chest hurts, /);
  });

  it('says the time too, so two check-ins of one day do not sound the same', async () => {
    const at = (hour: number) => new Date(2026, 10, 3, hour, 5);
    for (const hour of [9, 17]) {
      const deps = { newId: () => `c-${hour}`, now: () => at(hour).toISOString() };
      await startCheckin(db, 'papa', false, deps);
      await finishCheckin(db, `c-${hour}`, suggestion('green'), deps);
    }
    await openHistory();
    await screen.findAllByTestId('history-row');

    const [later, earlier] = rowLabels();
    expect(later).toContain(formatTime(at(17)));
    expect(earlier).toContain(formatTime(at(9)));
    expect(later).not.toBe(earlier);
  });

  it('marks a practice check-in as practice, in words', async () => {
    await checkin('papa', 2, 'green', true);
    await openHistory();

    const row = (await screen.findAllByTestId('history-row'))[0];
    expect(within(row).getByText(`${formatTime(dayAt(2))} · Practice`)).toBeOnTheScreen();
    expect(row.props.accessibilityLabel).toMatch(/practice check-in$/);
  });

  it('marks a smart (AI) check-in with an AI tag, in words, and a practice one with the practice tag only', async () => {
    await checkin('papa', 2, 'green', false);
    await checkin('dadi', 3, 'green', true);
    await openHistory();

    const rows = await screen.findAllByTestId('history-row');
    expect(within(rows[0]).getByText(`${formatTime(dayAt(2))} · AI`)).toBeOnTheScreen();
    expect(rows[0].props.accessibilityLabel).toMatch(/AI check-in$/);
    expect(within(rows[1]).getByText(`${formatTime(dayAt(3))} · Practice`)).toBeOnTheScreen();
    expect(rows[1].props.accessibilityLabel).not.toMatch(/AI check-in/);
  });

  it('shows a check-in that was never finished as "Not finished", with an empty ring and no colour', async () => {
    await checkin('papa', 2, null);
    await openHistory();

    const row = (await screen.findAllByTestId('history-row'))[0];
    expect(within(row).getByText('Not finished')).toBeOnTheScreen();
    expect(within(row).getByTestId('light-badge-none', HIDDEN)).toBeOnTheScreen();
  });

  it('heads each day once, in words and with its date', async () => {
    await checkin('papa', 0, 'green');
    await checkin('dadi', 0, 'red');
    await checkin('papa', 1, 'green');
    await checkin('papa', 9, 'green');
    await openHistory();
    await screen.findAllByTestId('history-row');

    expect(screen.getAllByRole('header').slice(1).map((day) => day.props.accessibilityLabel)).toEqual([
      `Today, ${formatDate(dayAt(0))}`,
      `Yesterday, ${formatDate(dayAt(1))}`,
      `${formatDate(dayAt(9))}, 9 days ago`,
    ]);
  });

  it('offers a care chat, and nothing to filter, when there is nothing yet', async () => {
    await openHistory();
    expect(screen.queryByRole('button', { name: 'Everyone' })).not.toBeOnTheScreen();

    await fireEvent.press(await screen.findByRole('button', { name: 'Start a care chat' }));

    await waitFor(() => expect(screen).toHavePathname('/chat'));
  });

  it('speaks the language of the app from top to bottom', async () => {
    await saveMember(db, member({ id: 'papa', name: 'पापा', face: 2 }));
    await saveMember(db, member({ id: 'dadi', name: 'दादी', face: 7 }));
    const id = await checkin('papa', 1, 'red');
    await setComplaint(db, id, 'सीने में दर्द');
    await renderScreens({ ...routes, _layout: layoutIn('Hindi') }, '/history?memberId=papa');
    await screen.findAllByTestId('history-row');

    const words = within(screen.getByTestId('history-list')).getAllByText(/./).map((node) => String(node.props.children));
    expect(words.length).toBeGreaterThan(12);
    // Only the clock and the letters AI stay as they are.
    expect(words.filter((text) => /[a-z]/i.test(text.replace(/\b(am|pm|AI)\b/g, '')))).toEqual([]);
  });
});

describe('History: small phones and large text', () => {
  const untouched = Dimensions.get('window');
  const phone = (change: { width?: number; fontScale?: number }) =>
    Dimensions.set({ window: { ...untouched, ...change }, screen: { ...untouched, ...change } });
  afterEach(() => Dimensions.set({ window: untouched, screen: untouched }));

  it.each([
    [320, 'under the words', true],
    [420, 'in a column of its own', false],
  ])('at %i dp puts the lamp and its word %s, and keeps the vine', async (width, _where, under) => {
    phone({ width });
    await checkin('papa', 1, 'yellow');
    await openHistory();

    const row = (await screen.findAllByTestId('history-row'))[0];
    // Which of the row's own columns each thing is in.
    const column = (node: ReturnType<typeof screen.getByText>) => {
      let at = node;
      while (at.parent !== null && at.parent !== row) at = at.parent;
      return row.children.indexOf(at);
    };
    const words = column(within(row).getByText('Papa'));
    const lamp = column(within(row).getByTestId('light-badge-yellow', HIDDEN));
    expect(words).toBeGreaterThanOrEqual(0);
    expect(column(within(row).getByText('Watch closely'))).toBe(lamp);
    expect(lamp === words).toBe(under);
    expect(screen.getAllByTestId('vine', HIDDEN).length).toBeGreaterThan(0);
  });

  it('never cuts the words of a chip when text is large, and lets it be as wide as the page', async () => {
    const name = 'Lakshmi Venkataraman Iyer Subramaniam Rao';
    await saveMember(db, member({ id: 'papa', name, face: 2 }));
    await checkin('papa', 1, 'red');
    const openIn = async (fontScale: number) => {
      phone({ width: 320, fontScale });
      const view = await renderScreens({ ...routes, _layout: layoutIn('Hinglish') }, '/history');
      await screen.findAllByTestId('history-row');
      return view;
    };
    const chips = () =>
      ['Turant madad ki zaroorat', name].map((label) => {
        const chip = screen.getByRole('button', { name: label });
        return { chip, words: within(chip).getByText(label) };
      });

    const view = await openIn(1);
    for (const { words } of chips()) expect(words.props.numberOfLines).toBe(2);
    await view.unmount();

    await openIn(2);
    for (const { chip, words } of chips()) {
      expect(words.props.numberOfLines).toBeUndefined();
      expect(words).toHaveStyle({ maxWidth: undefined, flexShrink: 1 });
      expect(chip).toHaveStyle({ maxWidth: 320 - 2 * tokens.space[3] });
    }
  });

  it('goes to one column without the vine or the branch when text is large, and loses no words', async () => {
    phone({ width: 320, fontScale: Math.fround(1.3) });
    const id = await checkin('papa', 1, 'yellow');
    await setComplaint(db, id, 'Fever and headache');
    await openHistory();

    const row = (await screen.findAllByTestId('history-row'))[0];
    expect(row).toHaveStyle({ flexDirection: undefined });
    for (const words of ['Papa', 'Fever and headache', 'Watch closely']) expect(within(row).getByText(words)).toBeOnTheScreen();
    expect(screen.queryByTestId('vine', HIDDEN)).toBeNull();
  });
});

describe('History: choosing a person', () => {
  beforeEach(async () => {
    await checkin('papa', 1, 'yellow');
    await checkin('dadi', 2, 'red');
    await checkin('papa', 3, 'green');
  });

  it('starts on Everyone, with one face chip per family member', async () => {
    await openHistory();
    await screen.findAllByTestId('history-row');

    expect(screen.getByRole('button', { name: 'Everyone' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Papa' })).not.toBeSelected();
    expect(screen.getByRole('button', { name: 'Dadi' })).not.toBeSelected();
    expect(rowLabels()).toHaveLength(3);
  });

  it("shows only that person's check-ins when a face is chosen, and all of them again on Everyone", async () => {
    await openHistory();
    await screen.findAllByTestId('history-row');

    await fireEvent.press(screen.getByRole('button', { name: 'Dadi' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(1));
    expect(rowLabels()[0]).toMatch(/^Dadi, Urgent/);
    expect(screen.getByRole('button', { name: 'Dadi' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Everyone' })).not.toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: 'Everyone' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(3));
    expect(screen.getByRole('button', { name: 'Everyone' })).toBeSelected();
  });

  it('opens already on one person when sent here with ?memberId=', async () => {
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');

    expect(screen.getByRole('button', { name: 'Papa' })).toBeSelected();
    expect(rowLabels()).toHaveLength(2);
    expect(rowLabels().every((label) => label.startsWith('Papa'))).toBe(true);
  });

  it('moves to another person when the tab is already open and is sent there with a new ?memberId=', async () => {
    await openHistory();
    await screen.findAllByTestId('history-row');

    await act(async () => testRouter.setParams({ memberId: 'dadi' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Dadi' })).toBeSelected());
    expect(rowLabels()).toHaveLength(1);
  });

  it('selects the person again when a second link names the same person after the filter was changed by hand', async () => {
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');
    await fireEvent.press(screen.getByRole('button', { name: 'Everyone' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Papa' })).not.toBeSelected());
    expect(screen.queryByRole('button', { name: 'Share with your doctor' })).not.toBeOnTheScreen();

    await act(async () => router.push('/(tabs)/history?memberId=papa&at=2'));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Papa' })).toBeSelected());
    expect(screen.getByRole('button', { name: 'Everyone' })).not.toBeSelected();
    expect(await screen.findByRole('button', { name: 'Share with your doctor' })).toBeOnTheScreen();
    await waitFor(() => expect(rowLabels()).toHaveLength(2));
  });

  it('does the same when the link is a params change on the open tab', async () => {
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');
    await fireEvent.press(screen.getByRole('button', { name: 'Dadi' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Dadi' })).toBeSelected());

    await act(async () => testRouter.setParams({ memberId: 'papa', at: '2' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Papa' })).toBeSelected());
    expect(await screen.findByRole('button', { name: 'Share with your doctor' })).toBeOnTheScreen();
  });

  it("selects the person again when a link comes back to a History they had widened", async () => {
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');
    await fireEvent.press(screen.getByRole('button', { name: 'Everyone' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(3));
    await fireEvent.press(screen.getAllByTestId('history-row')[0]);
    await screen.findByText(/^Result for /);

    await fireEvent.press(screen.getByText("A link to Papa's history"));

    await waitFor(() => expect(screen).toHavePathname('/history'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Papa' })).toBeSelected());
    expect(await screen.findByRole('button', { name: 'Share with your doctor' })).toBeOnTheScreen();
  });

  it('leaves the filter alone when nothing new has linked here: going elsewhere and back keeps the hand-picked person', async () => {
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');
    await fireEvent.press(screen.getByRole('button', { name: 'Dadi' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Dadi' })).toBeSelected());

    await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));
    await screen.findByText('The Family tab');
    await fireEvent.press(screen.getByRole('tab', { name: 'History' }));

    await waitFor(() => expect(rowLabels()).toHaveLength(1));
    expect(screen.getByRole('button', { name: 'Dadi' })).toBeSelected();
  });

  it('falls back to Everyone for someone who is no longer on this phone', async () => {
    await openHistory('/history?memberId=ghost');
    await screen.findAllByTestId('history-row');

    expect(screen.getByRole('button', { name: 'Everyone' })).toBeSelected();
    expect(rowLabels()).toHaveLength(3);
  });
});

describe('History: choosing a colour', () => {
  beforeEach(async () => {
    await checkin('papa', 1, 'yellow');
    await checkin('dadi', 2, 'red');
    await checkin('papa', 3, 'green');
    await checkin('dadi', 4, 'red');
    await checkin('papa', 5, null);
  });

  it('offers All, Care at home, Watch closely and Urgent, starting on All', async () => {
    await openHistory();
    await screen.findAllByTestId('history-row');

    for (const name of ['All', 'Care at home', 'Watch closely', 'Urgent']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: 'All' })).toBeSelected();
    expect(rowLabels()).toHaveLength(5);
  });

  it.each([
    ['Care at home', /Care at home/, 1],
    ['Watch closely', /Watch closely/, 1],
    ['Urgent', /Urgent/, 2],
  ] as const)('%s shows only the check-ins that ended that colour', async (chip, word, count) => {
    await openHistory();
    await screen.findAllByTestId('history-row');

    await fireEvent.press(screen.getByRole('button', { name: chip }));

    await waitFor(() => expect(rowLabels()).toHaveLength(count));
    expect(screen.getByRole('button', { name: chip })).toBeSelected();
    expect(screen.getByRole('button', { name: 'All' })).not.toBeSelected();
    expect(rowLabels().every((label) => word.test(label))).toBe(true);
  });

  it('brings every check-in back, including the unfinished one, on All', async () => {
    await openHistory();
    await screen.findAllByTestId('history-row');
    await fireEvent.press(screen.getByRole('button', { name: 'Urgent' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(2));

    await fireEvent.press(screen.getByRole('button', { name: 'All' }));

    await waitFor(() => expect(rowLabels()).toHaveLength(5));
    expect(rowLabels().some((label) => label.includes('Not finished'))).toBe(true);
  });

  it('works together with the person: Dadi and Urgent', async () => {
    await openHistory('/history?memberId=dadi');
    await screen.findAllByTestId('history-row');

    await fireEvent.press(screen.getByRole('button', { name: 'Watch closely' }));
    expect(await screen.findByText('No check-ins like that')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Urgent' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(2));
    expect(rowLabels().every((label) => label.startsWith('Dadi, Urgent'))).toBe(true);
  });
});

describe('History: what the list is narrowed to', () => {
  beforeEach(async () => {
    await checkin('papa', 1, 'yellow');
    await checkin('dadi', 2, 'red');
  });

  it('says it in words, and puts everything back with one tap', async () => {
    await openHistory();
    await screen.findAllByTestId('history-row');
    expect(screen.queryByTestId('history-filter-line')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Dadi' }));
    await waitFor(() => expect(screen.getByTestId('history-filter-line')).toHaveTextContent('Showing check-ins for Dadi'));
    await fireEvent.press(screen.getByRole('button', { name: 'Urgent' }));
    await waitFor(() => expect(screen.getByTestId('history-filter-line')).toHaveTextContent('Showing check-ins for Dadi with the result “Urgent”'));

    await fireEvent.press(screen.getByRole('button', { name: 'Show all' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(2));
    expect(screen.queryByTestId('history-filter-line')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Everyone' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'All' })).toBeSelected();
  });

  it('never says there are no check-ins when a choice only hides them', async () => {
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');

    await fireEvent.press(screen.getByRole('button', { name: 'Urgent' }));

    expect(await screen.findByText('No check-ins like that')).toBeOnTheScreen();
    expect(screen.getByTestId('history-filter-line')).toHaveTextContent('Showing check-ins for Papa with the result “Urgent”');
    expect(screen.queryByText('No check-ins yet.')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Show all' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(2));
  });

  it('keeps every chip as wide as it was when it is chosen: the tick sits on the picture', async () => {
    await openHistory();
    await screen.findAllByTestId('history-row');
    const papa = () => screen.getByRole('button', { name: 'Papa' });
    expect(within(papa()).queryByTestId('chip-tick')).not.toBeOnTheScreen();

    await fireEvent.press(papa());

    await waitFor(() => expect(within(papa()).getByTestId('chip-tick')).toHaveStyle({ position: 'absolute' }));
  });
});

describe('History: a long list', () => {
  const inList = () => (screen.getByTestId('history-list').props.data as { kind: string }[]).filter((row) => row.kind === 'checkin').length;

  it('reads a page at a time, the next as the end comes near, and never cuts the list short again', async () => {
    await manyFor('papa', HISTORY_PAGE + 5);
    await openHistory();
    await waitFor(() => expect(inList()).toBe(HISTORY_PAGE));
    expect(rowLabels()[0]).toContain('yesterday');

    await fireEvent(screen.getByTestId('history-list'), 'endReached');
    await waitFor(() => expect(inList()).toBe(HISTORY_PAGE + 5));
    expect(screen.queryByRole('button', { name: 'Show older check-ins' })).not.toBeOnTheScreen();

    // Gone and come back: still as far down as before.
    await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'History' }));
    await waitFor(() => expect(inList()).toBe(HISTORY_PAGE + 5));
  });

  it('has a button for the older ones too, and says so when they cannot be read', async () => {
    await manyFor('papa', HISTORY_PAGE + 1);
    await openHistory();
    const older = await screen.findByRole('button', { name: 'Show older check-ins' });
    jest.spyOn(db, 'all').mockRejectedValueOnce(new Error('disk error'));

    await fireEvent.press(older);
    expect(await screen.findByText('The older ones could not be loaded.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(inList()).toBe(HISTORY_PAGE + 1));
  });
});

describe('History: opening a row', () => {
  it("opens a finished check-in's result", async () => {
    const id = await checkin('papa', 2, 'yellow');
    await openHistory();

    await fireEvent.press((await screen.findAllByTestId('history-row'))[0]);

    await waitFor(() => expect(screen).toHavePathname(`/result/${id}`));
    expect(await screen.findByText(`Result for ${id}`)).toBeOnTheScreen();
    // So the lantern does not play again.
    expect(screen.getByText('From history')).toBeOnTheScreen();
  });

  it('goes back into the very chat that was tapped, not the newest unfinished one', async () => {
    await checkin('papa', 2, null);
    const older = await checkin('papa', 20, null);
    await openHistory();

    await fireEvent.press((await screen.findAllByTestId('history-row'))[1]);

    await waitFor(() => expect(screen).toHavePathname('/chat/papa'));
    expect(await screen.findByText(`Chat for papa, check-in ${older}`)).toBeOnTheScreen();
  });

  it('opens one copy for a double tap', async () => {
    await checkin('papa', 2, 'green');
    await openHistory();
    const row = (await screen.findAllByTestId('history-row'))[0];

    await fireEvent.press(row);
    await fireEvent.press(row);
    await act(async () => testRouter.back());

    expect(screen).toHavePathname('/history');
  });

  it('keeps an id with ?, # and / in it whole on the way to the result and to the chat', async () => {
    const odd = 'a/b?c#d';
    await saveMember(db, member({ id: odd, name: 'Odd' }));
    const finished = await checkin(odd, 1, 'green');
    const open = await checkin(odd, 2, null);
    await openHistory();

    const rows = await screen.findAllByTestId('history-row');
    await fireEvent.press(rows[0]);
    expect(await screen.findByText(`Result for ${finished}`)).toBeOnTheScreen();

    await testRouter.back();
    await screen.findByRole('header', { name: 'Your health story.' });
    await fireEvent.press((await screen.findAllByTestId('history-row'))[1]);
    expect(await screen.findByText(`Chat for ${odd}, check-in ${open}`)).toBeOnTheScreen();
  });
});

describe('History: reading again on return', () => {
  it('shows a check-in made on another screen when the tab comes back into view', async () => {
    await openHistory();
    expect(await screen.findByText('No check-ins yet.')).toBeOnTheScreen();

    await checkin('papa', 1, 'red');
    await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));
    await screen.findByText('The Family tab');
    await fireEvent.press(screen.getByRole('tab', { name: 'History' }));

    await waitFor(() => expect(rowLabels()).toHaveLength(1));
    expect(rowLabels()[0]).toMatch(/^Papa, Urgent/);
  });

  it('says so, and offers another try, when the history cannot be read', async () => {
    await checkin('papa', 1, 'green');
    jest.spyOn(db, 'all').mockRejectedValueOnce(new Error('disk error'));
    await openHistory();

    expect(await screen.findByText('Your check-ins could not be loaded.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(1));
    expect(screen.queryByText('Your check-ins could not be loaded.')).not.toBeOnTheScreen();
  });
});

describe('History: a read that fails once there is a list', () => {
  const FAILED = 'Your check-ins could not be loaded.';
  beforeEach(async () => {
    await checkin('papa', 1, 'green');
    await checkin('dadi', 2, 'red');
  });

  it('never leaves the old rows under a new choice, and reads that choice on Try again', async () => {
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');
    const broken = jest.spyOn(db, 'all').mockRejectedValue(new Error('disk error'));

    await fireEvent.press(screen.getByRole('button', { name: 'Everyone' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Urgent' }));

    expect(await screen.findByText(FAILED)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Urgent' })).toBeSelected();
    expect(rowLabels()).toEqual([]);
    expect(screen.getByTestId('history-filter-line')).toHaveTextContent('Showing check-ins with the result “Urgent”');
    expect(screen.queryByText('No check-ins like that')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Share with your doctor' })).not.toBeOnTheScreen();

    broken.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(rowLabels()).toHaveLength(1));
    expect(rowLabels()[0]).toMatch(/^Dadi, Urgent/);
    expect(screen.queryByText(FAILED)).not.toBeOnTheScreen();
  });

  it('keeps the list and says so when only reading it again failed', async () => {
    await openHistory();
    await screen.findAllByTestId('history-row');
    jest.spyOn(db, 'all').mockRejectedValue(new Error('disk error'));

    await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'History' }));

    expect(await screen.findByText(FAILED)).toBeOnTheScreen();
    expect(rowLabels()).toHaveLength(2);
  });

  it('takes a deleted check-in off the list even when the list cannot be read again', async () => {
    await openHistory();
    await fireEvent((await screen.findAllByTestId('history-row'))[0], 'longPress');
    await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    jest.spyOn(db, 'all').mockRejectedValue(new Error('disk error'));

    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText(FAILED)).toBeOnTheScreen();
    expect(rowLabels()).toHaveLength(1);
    expect(rowLabels()[0]).toMatch(/^Dadi/);
  });

  it('moves the rows only to close the gap of a deleted one, and then holds them still again', async () => {
    const moving = () => screen.getByTestId('history-list').props.itemLayoutAnimation !== undefined;
    await openHistory();
    await fireEvent((await screen.findAllByTestId('history-row'))[0], 'longPress');
    await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    expect(moving()).toBe(false);

    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(rowLabels()).toHaveLength(1));
    expect(moving()).toBe(true);
    await waitFor(() => expect(moving()).toBe(false));
  });
});

describe('History: Share with your doctor', () => {
  beforeEach(async () => {
    await checkin('papa', 1, 'yellow');
    await checkin('dadi', 2, 'red');
  });

  it('is offered only when one person is chosen', async () => {
    await openHistory();
    await screen.findAllByTestId('history-row');
    expect(screen.queryByRole('button', { name: 'Share with your doctor' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Papa' }));
    expect(await screen.findByRole('button', { name: 'Share with your doctor' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Everyone' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Share with your doctor' })).not.toBeOnTheScreen());
  });

  it('is there at once when sent here for one person', async () => {
    await openHistory('/history?memberId=dadi');

    expect(await screen.findByRole('button', { name: 'Share with your doctor' })).toBeOnTheScreen();
  });

  it("makes that person's PDF and opens the share sheet for it", async () => {
    await openHistory('/history?memberId=papa');

    await fireEvent.press(await screen.findByRole('button', { name: 'Share with your doctor' }));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const { html } = printToFile.mock.calls[0][0] as { html: string };
    expect(html).toContain('Papa');
    expect(html).toContain('Answer for c-papa-1');
    expect(html).not.toContain('c-dadi-2');
    // Shared under the relation and the day, never under the name.
    expect(share).toHaveBeenCalledWith(expect.stringMatching(/^file:\/\/\/cache\/Print\/Sukoon-[^/]+-\d{4}-\d{2}-\d{2}\.pdf$/), {
      mimeType: 'application/pdf',
      dialogTitle: 'Share with your doctor',
    });
    expect(screen.queryByText("Couldn't make the PDF. Please try again.")).not.toBeOnTheScreen();
  });

  it('covers every check-in, as History shows them all', async () => {
    await manyFor('papa', 12, 3); // the two made above, with these, are 13 for Papa
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');

    await fireEvent.press(screen.getByRole('button', { name: 'Share with your doctor' }));

    await waitFor(() => expect(printToFile).toHaveBeenCalled());
    const { html } = printToFile.mock.calls[0][0] as { html: string };
    // 12 here plus the one made in beforeEach; none of the older ones are left out.
    expect(html.match(/class="checkin"/g)).toHaveLength(13);
    expect(html).toContain('Answer for c-papa-14');
  });

  it("says so in a toast when the PDF can't be made, and lets the person try again", async () => {
    printToFile.mockRejectedValueOnce(new Error('no print service'));
    await openHistory('/history?memberId=papa');

    await fireEvent.press(await screen.findByRole('button', { name: 'Share with your doctor' }));

    expect(await screen.findByText("Couldn't make the PDF. Please try again.")).toBeOnTheScreen();
    expect(share).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Share with your doctor' }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  });

  it('makes only one PDF however many times it is pressed while the first is still being made', async () => {
    let finish: (value: { uri: string; numberOfPages: number }) => void = () => {};
    printToFile.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    await openHistory('/history?memberId=papa');

    const button = await screen.findByRole('button', { name: 'Share with your doctor' });
    await fireEvent.press(button);
    await fireEvent.press(screen.getByRole('button', { name: 'Share with your doctor' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Share with your doctor' }));

    expect(printToFile).toHaveBeenCalledTimes(1);

    await act(async () => finish({ uri: 'file:///cache/Print/one.pdf', numberOfPages: 1 }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  });
});

describe('History: what the doctor said', () => {
  it('shows the answer on the row of a check-in that has one, and nothing on the others', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', face: 2 }));
    const id = await checkin('papa', 1, 'red');
    await checkin('papa', 2, 'green');
    await setDoctorFeedback(db, id, { verdict: 'agreed', note: '' });

    await openHistory();

    expect(await screen.findByText('Doctor: agreed with Sukoon')).toBeOnTheScreen();
    expect(screen.getAllByText(/^Doctor:/)).toHaveLength(1);
  });
});
