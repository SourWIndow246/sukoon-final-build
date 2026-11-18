// The Home tab: a hero that starts a care chat, and the last three check-ins. Runs the real
// screens under the real tab layout, with a real in-memory database.

import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import type { OpenDb } from '../../src/db/Db';
import { finishCheckin, setComplaint, startCheckin } from '../../src/db/checkins';
import { saveMember } from '../../src/db/members';
import { setSetting } from '../../src/db/settings';
import { ids, member, suggestion } from '../db/fixtures';
import { closeDb, freshDb } from './currentDb';
import { renderScreens, tabRoutes } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);

let db: OpenDb;

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY).toISOString();

/** A finished check-in for `memberId` that started `days` days ago. */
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
}

async function renderHome() {
  return renderScreens(tabRoutes, '/home');
}

beforeEach(async () => {
  db = await freshDb();
  await saveMember(db, member({ id: 'papa', name: 'Papa', face: 2 }));
  await saveMember(db, member({ id: 'dadi', name: 'Dadi', face: 7 }));
});

afterEach(async () => {
  await closeDb();
});

describe('Home hero', () => {
  it('asks how the person is feeling and offers to start a care chat', async () => {
    await renderHome();

    expect(await screen.findByText('Not feeling quite like yourself?')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Start a care chat' })).toBeOnTheScreen();
  });

  it('opens the Care chat tab from the hero button', async () => {
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Start a care chat' }));

    await waitFor(() => expect(screen).toHavePathname('/chat'));
  });
});

describe('Home recent check-ins', () => {
  it('says so when there are none yet', async () => {
    await renderHome();

    expect(await screen.findByText('No check-ins yet')).toBeOnTheScreen();
  });

  it('lists the last three, newest first, each with who, why, when and how it went', async () => {
    await checkin('papa', 30, 'Cough at night', 'green');
    await checkin('dadi', 20, 'Acidity', 'yellow');
    await checkin('papa', 1, 'Chest pain', 'red');
    await checkin('dadi', 0, 'Headache', 'green');
    await renderHome();

    const rows = await screen.findAllByTestId('recent-checkin');

    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText('Dadi')).toBeOnTheScreen();
    expect(within(rows[0]).getByText('Headache')).toBeOnTheScreen();
    expect(within(rows[0]).getByText('today')).toBeOnTheScreen();
    expect(within(rows[0]).getByText('Care at home')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('Papa')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('Chest pain')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('yesterday')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('Urgent')).toBeOnTheScreen();
    expect(within(rows[2]).getByText('Acidity')).toBeOnTheScreen();
    expect(within(rows[2]).getByText('20 days ago')).toBeOnTheScreen();
    expect(within(rows[2]).getByText('Observe')).toBeOnTheScreen();
    expect(screen.queryByText('Cough at night')).not.toBeOnTheScreen();
    expect(screen.queryByText('No check-ins yet')).not.toBeOnTheScreen();
  });

  it('marks a practice check-in as practice, and one still open as in progress', async () => {
    await checkin('papa', 2, 'Fever', 'green', true);
    await startCheckin(db, 'dadi', false, { newId: ids('open'), now: () => daysAgo(0) });
    await renderHome();

    const rows = await screen.findAllByTestId('recent-checkin');

    expect(within(rows[0]).getByText('In progress')).toBeOnTheScreen();
    expect(within(rows[0]).getByText('Check-in')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('2 days ago · Practice')).toBeOnTheScreen();
  });

  it('describes check-ins in the language chosen in Settings', async () => {
    await setSetting(db, 'language', 'Hinglish');
    await checkin('papa', 1, 'Bukhar', 'red', true);
    await startCheckin(db, 'dadi', false, { newId: ids('open'), now: () => daysAgo(0) });
    await renderHome();

    const rows = await screen.findAllByTestId('recent-checkin');

    expect(within(rows[0]).getByText('Chal raha hai')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('Turant')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('kal · Practice')).toBeOnTheScreen();
  });

  it('shows a check-in added elsewhere when the user comes back to Home', async () => {
    await renderHome();
    await screen.findByText('No check-ins yet');

    await checkin('papa', 0, 'Sore throat', 'green');
    await fireEvent.press(screen.getByRole('tab', { name: 'Family' }));
    await waitFor(() => expect(screen).toHavePathname('/family'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));

    expect(await screen.findByText('Sore throat')).toBeOnTheScreen();
    expect(screen.queryByText('No check-ins yet')).not.toBeOnTheScreen();
  });
});
