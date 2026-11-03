// History ("Your health story."): the real tab under the real tab layout, with real expo-router
// navigation and a real in-memory database. The result, chat and paywall are stand-ins, so the
// tests check where a tap sent the user. Print and share are native, so they are mocks.

import { Text as NativeText } from 'react-native';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { testRouter } from 'expo-router/testing-library';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { finishCheckin, addMessage, setDoctorFeedback, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { setSetting } from '../../src/db/settings';
import { formatDate } from '../../src/domain/dateText';
import type { Light } from '../../src/domain/types';
import { tokens } from '../../src/theme/tokens';
import { member, suggestion } from '../db/fixtures';
import { makeReportFile, resetFiles } from '../export/fakeFileSystem';
import { closeDb, freshDb } from './currentDb';
import { renderScreens, tabRoutes } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
jest.mock('expo-print', () => ({ printToFileAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);

const printToFile = Print.printToFileAsync as jest.Mock;
const share = Sharing.shareAsync as jest.Mock;

const dark = tokens.color.dark;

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
  const { checkinId } = useLocalSearchParams<{ checkinId: string }>();
  const router = useRouter();
  return (
    <>
      <NativeText>{`Result for ${checkinId}`}</NativeText>
      {/* The same link the real result screen's "Export for your doctor" follows (ResultView). */}
      <NativeText accessibilityRole="button" onPress={() => router.push('/(tabs)/history?memberId=papa')}>
        Export for your doctor, from the result
      </NativeText>
    </>
  );
}
function ChatStandIn() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  return <NativeText>{`Chat for ${memberId}`}</NativeText>;
}
function PaywallStandIn() {
  return <NativeText>Paywall stand-in</NativeText>;
}

const routes = {
  ...tabRoutes,
  'result/[checkinId]': ResultStandIn,
  'chat/[memberId]': ChatStandIn,
  paywall: PaywallStandIn,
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
      `Papa, Observe, ${formatDate(dayAt(1))}, yesterday, AI check-in`,
      `Dadi, Urgent, ${formatDate(dayAt(3))}, 3 days ago, AI check-in`,
      `Papa, Care at home, ${formatDate(dayAt(20))}, 20 days ago, AI check-in`,
    ]);
  });

  it('shows the face, name, date and time-ago in each row, and the light as a dot with its word', async () => {
    await checkin('dadi', 3, 'red');
    await openHistory();

    const row = (await screen.findAllByTestId('history-row'))[0];
    expect(within(row).getByText('Dadi')).toBeOnTheScreen();
    expect(within(row).getByText(`${formatDate(dayAt(3))} · 3 days ago · AI`)).toBeOnTheScreen();
    expect(within(row).getByText('Urgent')).toBeOnTheScreen();
    expect(within(row).getByRole('image')).toBeOnTheScreen();
    expect(within(row).getByTestId('history-dot')).toHaveStyle({ backgroundColor: dark.red });
  });

  it('marks a practice check-in as practice, in words', async () => {
    await checkin('papa', 2, 'green', true);
    await openHistory();

    const row = (await screen.findAllByTestId('history-row'))[0];
    expect(within(row).getByText(`${formatDate(dayAt(2))} · 2 days ago · Practice`)).toBeOnTheScreen();
    expect(row.props.accessibilityLabel).toMatch(/practice check-in$/);
  });

  it('marks a smart (AI) check-in with an AI tag, in words, and a practice one with the practice tag only', async () => {
    await checkin('papa', 2, 'green', false);
    await checkin('dadi', 3, 'green', true);
    await openHistory();

    const rows = await screen.findAllByTestId('history-row');
    expect(within(rows[0]).getByText(`${formatDate(dayAt(2))} · 2 days ago · AI`)).toBeOnTheScreen();
    expect(rows[0].props.accessibilityLabel).toMatch(/AI check-in$/);
    expect(within(rows[1]).getByText(`${formatDate(dayAt(3))} · 3 days ago · Practice`)).toBeOnTheScreen();
    expect(rows[1].props.accessibilityLabel).not.toMatch(/AI check-in/);
  });

  it('shows a check-in that was never finished as "Not finished", with an empty ring and no colour', async () => {
    await checkin('papa', 2, null);
    await openHistory();

    const row = (await screen.findAllByTestId('history-row'))[0];
    expect(within(row).getByText('Not finished')).toBeOnTheScreen();
    expect(within(row).getByTestId('history-dot')).toHaveStyle({ backgroundColor: 'transparent' });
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

  it('opens already on one person when sent here with ?memberId=, as the result screen does', async () => {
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
    expect(screen.queryByRole('button', { name: 'Export for your doctor' })).not.toBeOnTheScreen();

    await act(async () => testRouter.navigate('/history?memberId=papa'));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Papa' })).toBeSelected());
    expect(screen.getByRole('button', { name: 'Everyone' })).not.toBeSelected();
    expect(await screen.findByRole('button', { name: 'Export for your doctor' })).toBeOnTheScreen();
    await waitFor(() => expect(rowLabels()).toHaveLength(2));
  });

  it('does the same when the link is a params change on the open tab', async () => {
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');
    await fireEvent.press(screen.getByRole('button', { name: 'Dadi' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Dadi' })).toBeSelected());

    await act(async () => testRouter.setParams({ memberId: 'papa' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Papa' })).toBeSelected());
    expect(await screen.findByRole('button', { name: 'Export for your doctor' })).toBeOnTheScreen();
  });

  it("selects the person again when the result screen's Export link comes back to a History they had widened", async () => {
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');
    await fireEvent.press(screen.getByRole('button', { name: 'Everyone' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(3));
    await fireEvent.press(screen.getAllByTestId('history-row')[0]);
    await screen.findByText(/^Result for /);

    await fireEvent.press(screen.getByText('Export for your doctor, from the result'));

    await waitFor(() => expect(screen).toHavePathname('/history'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Papa' })).toBeSelected());
    expect(await screen.findByRole('button', { name: 'Export for your doctor' })).toBeOnTheScreen();
  });

  it('leaves the filter alone when nothing new has linked here: going elsewhere and back keeps the hand-picked person', async () => {
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');
    await fireEvent.press(screen.getByRole('button', { name: 'Dadi' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Dadi' })).toBeSelected());

    await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));
    await screen.findByRole('header', { name: 'Who is not feeling well today?' });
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

  it('offers All, Care at home, Observe and Urgent, starting on All', async () => {
    await openHistory();
    await screen.findAllByTestId('history-row');

    for (const name of ['All', 'Care at home', 'Observe', 'Urgent']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: 'All' })).toBeSelected();
    expect(rowLabels()).toHaveLength(5);
  });

  it.each([
    ['Care at home', /Care at home/, 1],
    ['Observe', /Observe/, 1],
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

    await fireEvent.press(screen.getByRole('button', { name: 'Observe' }));
    expect(await screen.findByText('No check-ins yet.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Urgent' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(2));
    expect(rowLabels().every((label) => label.startsWith('Dadi, Urgent'))).toBe(true);
  });
});

describe('History: the free plan', () => {
  it('shows the ten newest and then one "Unlock full history" row, which opens the paywall', async () => {
    await manyFor('papa', 12);
    await openHistory();
    await screen.findAllByTestId('history-row');

    expect(rowLabels()).toHaveLength(10);
    expect(rowLabels()[0]).toContain('yesterday'); // the newest
    expect(rowLabels()[9]).toContain('10 days ago'); // the tenth newest; 11 and 12 days ago are held back
    expect(screen.getAllByRole('button', { name: 'Unlock full history' })).toHaveLength(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Unlock full history' }));

    await waitFor(() => expect(screen).toHavePathname('/paywall'));
  });

  it('shows no unlock row when there are exactly ten', async () => {
    await manyFor('papa', 10);
    await openHistory();
    await screen.findAllByTestId('history-row');

    expect(rowLabels()).toHaveLength(10);
    expect(screen.queryByRole('button', { name: 'Unlock full history' })).not.toBeOnTheScreen();
  });

  it('counts the ten for the current filter, not for everyone', async () => {
    await manyFor('papa', 12);
    await checkin('dadi', 15, 'red');
    await checkin('dadi', 16, 'red');
    await openHistory();
    await screen.findAllByTestId('history-row');

    await fireEvent.press(screen.getByRole('button', { name: 'Dadi' }));

    // Dadi has only two, so nothing is held back for her, although the family has fourteen.
    await waitFor(() => expect(rowLabels()).toHaveLength(2));
    expect(screen.queryByRole('button', { name: 'Unlock full history' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Papa' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(10));
    expect(screen.getByRole('button', { name: 'Unlock full history' })).toBeOnTheScreen();
  });

  it('shows everything on Plus, with no unlock row, and deletes nothing either way', async () => {
    await manyFor('papa', 12);
    await setSetting(db, 'plus', '1');
    await openHistory();
    await screen.findAllByTestId('history-row');

    expect(rowLabels()).toHaveLength(12);
    expect(screen.queryByRole('button', { name: 'Unlock full history' })).not.toBeOnTheScreen();
    expect((await db.first<{ n: number }>('SELECT COUNT(*) AS n FROM checkins'))?.n).toBe(12);
  });

  it('holds the older ones back, not away: they are still saved on the free plan', async () => {
    await manyFor('papa', 12);
    await openHistory();
    await screen.findAllByTestId('history-row');

    expect((await db.first<{ n: number }>('SELECT COUNT(*) AS n FROM checkins'))?.n).toBe(12);
  });
});

describe('History: opening a row', () => {
  it("opens a finished check-in's result", async () => {
    const id = await checkin('papa', 2, 'yellow');
    await openHistory();

    await fireEvent.press((await screen.findAllByTestId('history-row'))[0]);

    await waitFor(() => expect(screen).toHavePathname(`/result/${id}`));
    expect(await screen.findByText(`Result for ${id}`)).toBeOnTheScreen();
  });

  it("goes back into the chat for a check-in that was never finished", async () => {
    await checkin('papa', 2, null);
    await openHistory();

    await fireEvent.press((await screen.findAllByTestId('history-row'))[0]);

    await waitFor(() => expect(screen).toHavePathname('/chat/papa'));
    expect(await screen.findByText('Chat for papa')).toBeOnTheScreen();
  });

  it('keeps an id with ?, # and / in it whole on the way to the result and to the chat', async () => {
    const odd = 'a/b?c#d';
    await saveMember(db, member({ id: odd, name: 'Odd' }));
    const finished = await checkin(odd, 1, 'green');
    await checkin(odd, 2, null);
    await openHistory();

    const rows = await screen.findAllByTestId('history-row');
    await fireEvent.press(rows[0]);
    expect(await screen.findByText(`Result for ${finished}`)).toBeOnTheScreen();

    await testRouter.back();
    await screen.findByRole('header', { name: 'Your health story.' });
    await fireEvent.press((await screen.findAllByTestId('history-row'))[1]);
    expect(await screen.findByText(`Chat for ${odd}`)).toBeOnTheScreen();
  });
});

describe('History: reading again on return', () => {
  it('shows a check-in made on another screen when the tab comes back into view', async () => {
    await openHistory();
    expect(await screen.findByText('No check-ins yet.')).toBeOnTheScreen();

    await checkin('papa', 1, 'red');
    await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));
    await screen.findByRole('header', { name: 'Who is not feeling well today?' });
    await fireEvent.press(screen.getByRole('tab', { name: 'History' }));

    await waitFor(() => expect(rowLabels()).toHaveLength(1));
    expect(rowLabels()[0]).toMatch(/^Papa, Urgent/);
  });

  it('notices Plus switched on elsewhere and lifts the ten-row limit', async () => {
    await manyFor('papa', 12);
    await openHistory();
    await screen.findAllByTestId('history-row');
    expect(rowLabels()).toHaveLength(10);

    await setSetting(db, 'plus', '1');
    await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));
    await screen.findByRole('header', { name: 'Who is not feeling well today?' });
    await fireEvent.press(screen.getByRole('tab', { name: 'History' }));

    await waitFor(() => expect(rowLabels()).toHaveLength(12));
  });

  it('says so, and offers another try, when the history cannot be read', async () => {
    await checkin('papa', 1, 'green');
    jest.spyOn(db, 'all').mockRejectedValueOnce(new Error('disk error'));
    await openHistory();

    expect(await screen.findByText('Your health story could not be loaded.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(rowLabels()).toHaveLength(1));
    expect(screen.queryByText('Your health story could not be loaded.')).not.toBeOnTheScreen();
  });
});

describe('History: Export for your doctor', () => {
  beforeEach(async () => {
    await checkin('papa', 1, 'yellow');
    await checkin('dadi', 2, 'red');
  });

  it('is offered only when one person is chosen', async () => {
    await openHistory();
    await screen.findAllByTestId('history-row');
    expect(screen.queryByRole('button', { name: 'Export for your doctor' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Papa' }));
    expect(await screen.findByRole('button', { name: 'Export for your doctor' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Everyone' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Export for your doctor' })).not.toBeOnTheScreen());
  });

  it('is there at once when sent here for one person', async () => {
    await openHistory('/history?memberId=dadi');

    expect(await screen.findByRole('button', { name: 'Export for your doctor' })).toBeOnTheScreen();
  });

  it("makes that person's PDF and opens the share sheet for it", async () => {
    await openHistory('/history?memberId=papa');

    await fireEvent.press(await screen.findByRole('button', { name: 'Export for your doctor' }));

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

  it('covers every check-in on the free plan, not just the ten History shows', async () => {
    await manyFor('papa', 12, 3); // the two made above, with these, are 13 for Papa
    await openHistory('/history?memberId=papa');
    await screen.findAllByTestId('history-row');
    expect(rowLabels()).toHaveLength(10);

    await fireEvent.press(screen.getByRole('button', { name: 'Export for your doctor' }));

    await waitFor(() => expect(printToFile).toHaveBeenCalled());
    const { html } = printToFile.mock.calls[0][0] as { html: string };
    // 12 here plus the one made in beforeEach; none of the older ones are left out.
    expect(html.match(/class="checkin"/g)).toHaveLength(13);
    expect(html).toContain('Answer for c-papa-14');
  });

  it("says so in a toast when the PDF can't be made, and lets the person try again", async () => {
    printToFile.mockRejectedValueOnce(new Error('no print service'));
    await openHistory('/history?memberId=papa');

    await fireEvent.press(await screen.findByRole('button', { name: 'Export for your doctor' }));

    expect(await screen.findByText("Couldn't make the PDF. Please try again.")).toBeOnTheScreen();
    expect(share).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Export for your doctor' }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  });

  it('makes only one PDF however many times it is pressed while the first is still being made', async () => {
    let finish: (value: { uri: string; numberOfPages: number }) => void = () => {};
    printToFile.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    await openHistory('/history?memberId=papa');

    const button = await screen.findByRole('button', { name: 'Export for your doctor' });
    await fireEvent.press(button);
    await fireEvent.press(screen.getByRole('button', { name: 'Export for your doctor' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Export for your doctor' }));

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
