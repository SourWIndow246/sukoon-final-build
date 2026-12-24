// The Home tab: who is unwell today, the family on a branch to answer with, one big button, and the last few
// check-ins. The real screens under the real tab layout, with a real in-memory database. The chat, result and
// person form are stand-ins, so the tests check where a tap sent the user.

import { Dimensions, StyleSheet, Text as NativeText } from 'react-native';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';

import type { OpenDb } from '../../src/db/Db';
import { addMessage, finishCheckin, setComplaint, startCheckin } from '../../src/db/checkins';
import { saveMember } from '../../src/db/members';
import type { Lang } from '../../src/domain/types';
import { tokens } from '../../src/theme/tokens';
import { ids, member, suggestion } from '../db/fixtures';
import { closeDb, freshDb } from './currentDb';
import { layoutIn, renderScreens, tabRoutes } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);

/** Whether each lantern was told to come on, at the moment it was first drawn. */
const mockLanternsMounted: boolean[] = [];
jest.mock('../../src/ui/art', () => {
  const art = jest.requireActual('../../src/ui/art');
  const { useState } = jest.requireActual('react');
  const { LogoLantern } = art;
  return {
    ...art,
    LogoLantern: (props: { size: number; play?: boolean; cord?: number }) => {
      useState(() => mockLanternsMounted.push(props.play === true));
      return <LogoLantern {...props} />;
    },
  };
});

let db: OpenDb;

const HIDDEN = { includeHiddenElements: true } as const;
const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY).toISOString();

/** A finished check-in for `memberId` that started `days` days ago. Its id is c<days>-1. */
async function checkin(
  memberId: string,
  days: number,
  complaint: string,
  light: 'green' | 'yellow' | 'red',
  practice = false,
) {
  const deps = { newId: ids(`c${days}`), now: () => daysAgo(days) };
  const id = await startCheckin(db, memberId, practice, deps);
  await setComplaint(db, id, complaint);
  await finishCheckin(db, id, suggestion(light, { practice }), deps);
  return id;
}

/** One that was begun and left. */
async function openCheckin(memberId: string) {
  const deps = { newId: ids('open'), now: () => daysAgo(0) };
  const id = await startCheckin(db, memberId, false, deps);
  await addMessage(db, id, { role: 'user', text: 'Hello' }, deps); // one with nothing said is not listed
  return id;
}

function ResultStandIn() {
  const { checkinId, from } = useLocalSearchParams<{ checkinId: string; from?: string }>();
  return <NativeText>{`Result for ${checkinId} from ${from}`}</NativeText>;
}
function ChatStandIn() {
  const { memberId, checkin: id } = useLocalSearchParams<{ memberId: string; checkin?: string }>();
  return <NativeText>{`Chat for ${memberId}, check-in ${id ?? 'new'}`}</NativeText>;
}
const FormStandIn = () => <NativeText>A new person</NativeText>;

const routes = {
  ...tabRoutes,
  'result/[checkinId]': ResultStandIn,
  'chat/[memberId]': ChatStandIn,
  'member/edit': FormStandIn,
};

async function renderHome(lang?: Lang) {
  return renderScreens(lang ? { ...routes, _layout: layoutIn(lang) } : routes, '/home');
}

/** Adds people in this order, the first the longest ago. */
async function addFamily(...names: string[]) {
  for (const [index, name] of names.entries()) {
    const createdAt = `2026-01-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`;
    await saveMember(db, member({ id: name.toLowerCase(), name, createdAt }));
  }
}

const before = Dimensions.get('window');
const screenOf = (width: number, fontScale = 1) =>
  Dimensions.set({ window: { ...before, width, height: 800, fontScale: Math.fround(fontScale) } });

const start = () => screen.findByRole('button', { name: 'Start a care chat' });

beforeEach(async () => {
  db = await freshDb();
  screenOf(360);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await act(async () => Dimensions.set({ window: before }));
  await closeDb();
});

describe('Home: who is unwell', () => {
  it('asks, and shows the family to answer with', async () => {
    await addFamily('Papa', 'Dadi');
    await renderHome();

    expect(await screen.findByRole('header', { name: 'Who is not feeling well today?' })).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Papa' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Dadi' })).toBeOnTheScreen();
  });

  it("opens that person's care chat from their face, once however often it is tapped", async () => {
    await addFamily('Papa', 'Dadi');
    const view = await renderHome();
    const face = await screen.findByRole('button', { name: 'Dadi' });

    await fireEvent.press(face);
    await fireEvent.press(face);

    expect(await screen.findByText('Chat for dadi, check-in new')).toBeOnTheScreen();
    expect(view.getRouterState()?.routes[0].state?.routes).toHaveLength(2); // Home and one chat over it
  });

  it('opens the Care chat tab from the big button, to choose there', async () => {
    await addFamily('Papa', 'Dadi');
    await renderHome();

    await fireEvent.press(await start());

    await waitFor(() => expect(screen).toHavePathname('/chat'));
  });

  it('goes straight to the chat from the big button when there is only one person', async () => {
    await addFamily('Papa');
    await renderHome();

    await fireEvent.press(await start());

    expect(await screen.findByText('Chat for papa, check-in new')).toBeOnTheScreen();
  });

  it('has a leaf to add somebody while the family is small', async () => {
    await addFamily('Papa', 'Dadi');
    await renderHome();

    await fireEvent.press(await screen.findByTestId('home-add'));

    expect(await screen.findByText('A new person')).toBeOnTheScreen();
  });

  it('shows the way to everyone when the family is bigger than the branch, and those with a late check-in on it', async () => {
    await addFamily('Raghu', 'Savitri', 'Vinod', 'Kamla', 'Rajesh', 'Meena', 'Isha');
    await checkin('isha', 1, 'Cough', 'green');
    await renderHome();

    const branch = await screen.findByTestId('home-branch');
    const names = within(branch).getAllByRole('button').map((leaf) => leaf.props.accessibilityLabel);
    expect(names).toEqual(['Raghu', 'Savitri', 'Vinod', 'Isha', 'Everyone in the family, 7 people']);

    await fireEvent.press(screen.getByTestId('home-everyone'));
    await waitFor(() => expect(screen).toHavePathname('/chat'));
  });

  it('never offers a care chat about someone who has died', async () => {
    await addFamily('Papa');
    await saveMember(db, member({ id: 'dada', name: 'Dada', passedAway: true }));
    await renderHome();

    await screen.findByRole('button', { name: 'Papa' });
    expect(screen.queryByRole('button', { name: 'Dada' })).not.toBeOnTheScreen();
  });

  it('never invites anyone to finish a care chat about someone who has died, and keeps their results', async () => {
    await addFamily('Papa', 'Dada');
    for (const days of [2, 3]) await checkin('papa', days, 'Cough', 'green');
    const result = await checkin('dada', 4, 'Fever', 'yellow');
    // More of them than Home reads at once.
    for (let n = 0; n < 6; n += 1) {
      const deps = { newId: ids(`left${n}`), now: () => daysAgo(0) };
      await addMessage(db, await startCheckin(db, 'dada', false, deps), { role: 'user', text: 'Hello' }, deps);
    }
    await saveMember(db, member({ id: 'dada', name: 'Dada', passedAway: true }));
    await renderHome();

    const rows = await screen.findAllByTestId('recent-checkin');

    expect(rows).toHaveLength(3); // the list still fills
    expect(screen.queryByText('Not finished')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'See all check-ins' })).not.toBeOnTheScreen();
    await fireEvent.press(rows[2]);
    expect(await screen.findByText(`Result for ${result} from history`)).toBeOnTheScreen();
  });

  it('asks for someone to look after when everyone saved has died', async () => {
    await saveMember(db, member({ id: 'dada', name: 'Dada', passedAway: true }));
    await renderHome();

    expect(await screen.findByRole('header', { name: 'Add someone you look after' })).toBeOnTheScreen();
    expect(screen.queryByText('Every family tree starts with one leaf')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Start a care chat' })).not.toBeOnTheScreen();
  });
});

describe('Home: the first day', () => {
  it('asks nothing until it knows who is there, then the lantern comes on', async () => {
    let answer!: () => void;
    const waiting = new Promise<void>((resolve) => (answer = resolve));
    const all = db.all.bind(db);
    jest.spyOn(db, 'all').mockImplementation(async (...args: Parameters<OpenDb['all']>) => {
      await waiting;
      return all(...args) as never;
    });
    await renderHome();

    expect(screen.queryByText('Who is not feeling well today?')).not.toBeOnTheScreen();
    expect(screen.getByTestId('logo-lantern', HIDDEN)).toBeOnTheScreen();
    mockLanternsMounted.length = 0;

    await act(async () => answer());

    expect(await screen.findByRole('header', { name: 'Every family tree starts with one leaf' })).toBeOnTheScreen();
    expect(mockLanternsMounted).toEqual([true]); // a new one, so its light starts from dark
  });

  it('welcomes them warmly and has one thing to do', async () => {
    await renderHome();

    expect(await screen.findByRole('header', { name: 'Every family tree starts with one leaf' })).toBeOnTheScreen();
    expect(screen.queryByText('Recent check-ins')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Add your first family member' }));

    expect(await screen.findByText('A new person')).toBeOnTheScreen();
  });

  it('is the same from the leaf waiting on the branch', async () => {
    await renderHome();

    await fireEvent.press(await screen.findByTestId('first-leaf', HIDDEN));

    expect(await screen.findByText('A new person')).toBeOnTheScreen();
  });
});

describe('Home: recent check-ins', () => {
  beforeEach(() => addFamily('Papa', 'Dadi'));

  it('says what will be here when there are none yet', async () => {
    await renderHome();

    expect(await screen.findByText('After a care chat, it shows up here.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'See all check-ins' })).not.toBeOnTheScreen();
  });

  it('lists the last three, newest first, each with who, why, when and how it went', async () => {
    await checkin('papa', 30, 'Cough at night', 'green');
    await checkin('dadi', 20, 'Acidity', 'yellow');
    await checkin('papa', 1, 'Chest pain', 'red');
    await checkin('dadi', 0, 'Headache', 'green');
    await renderHome();

    const rows = await screen.findAllByTestId('recent-checkin');

    expect(rows).toHaveLength(3);
    for (const [index, words] of [
      ['Dadi', 'Headache', 'Today', 'Care at home'],
      ['Papa', 'Chest pain', 'Yesterday', 'Urgent'],
      ['Dadi', 'Acidity', '20 days ago', 'Watch closely'],
    ].entries()) {
      for (const text of words) expect(within(rows[index]).getByText(text)).toBeOnTheScreen();
    }
    expect(screen.queryByText('Cough at night')).not.toBeOnTheScreen();
  });

  it('opens a finished one to look at again', async () => {
    const id = await checkin('papa', 1, 'Chest pain', 'red');
    await renderHome();

    await fireEvent.press(await screen.findByTestId('recent-checkin'));

    expect(await screen.findByText(`Result for ${id} from history`)).toBeOnTheScreen();
  });

  it('opens one left half way at its own chat, to go on with it', async () => {
    const id = await openCheckin('dadi');
    await renderHome();

    const row = await screen.findByTestId('recent-checkin');
    expect(within(row).getByText('Not finished')).toBeOnTheScreen();
    await fireEvent.press(row);

    expect(await screen.findByText(`Chat for dadi, check-in ${id}`)).toBeOnTheScreen();
  });

  it('is one button to a screen reader, which says all of it', async () => {
    await checkin('papa', 2, 'Fever', 'green', true);
    await renderHome();

    const row = await screen.findByTestId('recent-checkin');

    expect(row.props.accessibilityRole).toBe('button');
    expect(row.props.accessibilityLabel).toMatch(/^Papa, Care at home, Fever, 2 days ago, .*[Pp]ractice/);
    expect(within(row).getByText('2 days ago · Practice')).toBeOnTheScreen();
  });

  it('leads to the rest in History when there are more', async () => {
    for (const days of [1, 2, 3, 4]) await checkin('papa', days, 'Cough', 'green');
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'See all check-ins' }));

    await waitFor(() => expect(screen).toHavePathname('/history'));
  });

  it('shows a check-in added elsewhere when the user comes back to Home', async () => {
    await renderHome();
    await screen.findByText('After a care chat, it shows up here.');

    await checkin('papa', 0, 'Sore throat', 'green');
    await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));
    await waitFor(() => expect(screen).toHavePathname('/family'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));

    expect(await screen.findByText('Sore throat')).toBeOnTheScreen();
  });
});

describe('Home: when it cannot be read', () => {
  it('says so and tries again', async () => {
    await addFamily('Papa');
    const all = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await renderHome();

    expect(await screen.findByText('Your family and check-ins could not be loaded.')).toBeOnTheScreen();
    // Not the first day: nothing is known about the family.
    expect(screen.queryByText('Every family tree starts with one leaf')).not.toBeOnTheScreen();

    all.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: /^Try again/ }));

    expect(await screen.findByRole('button', { name: 'Papa' })).toBeOnTheScreen();
  });
});

describe('Home: languages, narrow phones and large text', () => {
  it.each([
    ['Hindi', 'आज किसकी तबीयत ठीक नहीं है?', 'हाल की बातचीत', 'घर पर देखभाल'],
    ['Hinglish', 'Aaj kiski tabiyat theek nahi hai?', 'Haal ki baatcheet', 'Ghar par dekhbhal'],
  ] as const)('is all in %s', async (lang, question, recent, word) => {
    await addFamily('Papa');
    await checkin('papa', 1, 'Cough', 'green');
    await renderHome(lang);

    expect(await screen.findByRole('header', { name: question })).toBeOnTheScreen();
    expect(await screen.findByRole('header', { name: recent })).toBeOnTheScreen();
    expect(screen.getByText(word)).toBeOnTheScreen();
  });

  it('keeps every leaf wide enough to press at 320 dp', async () => {
    screenOf(320);
    await addFamily('Raghu', 'Savitri', 'Vinod', 'Kamla', 'Rajesh', 'Meena');
    await renderHome();

    const branch = await screen.findByTestId('home-branch');
    const leaves = within(branch).getAllByRole('button');

    const widths = leaves.map((leaf) => StyleSheet.flatten(leaf.props.style).width as number);
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(tokens.touch);
    expect(widths.reduce((sum, width) => sum + width, 0)).toBeLessThanOrEqual(320 - 2 * tokens.space[3] + 0.01);
  });

  it('with large text gives each person a whole row, with the big button before them', async () => {
    screenOf(320, 2);
    await addFamily('Raghu', 'Savitri', 'Vinod', 'Kamla', 'Rajesh', 'Meena');
    await checkin('raghu', 1, 'Cough', 'green');
    await renderHome();

    await start();
    expect(screen.queryByTestId('home-branch')).not.toBeOnTheScreen();
    const names = screen.getAllByRole('button').map((button) => String(button.props.accessibilityLabel));
    const at = (name: RegExp) => names.findIndex((label) => name.test(label));
    expect(at(/^Start a care chat/)).toBeLessThan(at(/^Raghu/));
    expect(at(/^Everyone in the family, 6 people/)).toBeGreaterThan(at(/^Vinod/));
    expect(screen.getByTestId('recent-checkin')).toBeOnTheScreen();
  });
});
