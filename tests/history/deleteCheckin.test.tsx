// Deleting a check-in from History: long-press a row (or use its "Delete" action), type DELETE,
// confirm. The real tab and the real in-memory database, as in tests/screens/history.test.tsx.

import { Text as NativeText } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { addMessage, finishCheckin, getCheckin, messagesFor, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import type { Light } from '../../src/domain/types';
import { isDeleteWord } from '../../src/history/DeleteCheckinSheet';
import { member, suggestion } from '../db/fixtures';
import { closeDb, freshDb } from '../screens/currentDb';
import { renderScreens, tabRoutes } from '../screens/harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);

let db: OpenDb;

const DAY = 24 * 60 * 60 * 1000;
const dayAt = (days: number) => new Date(Date.now() - days * DAY);

/** A check-in that began `days` ago; with a light it is finished, without one it is left open. */
async function checkin(memberId: string, days: number, light: Light | null): Promise<string> {
  const id = `c-${memberId}-${days}`;
  const deps = { newId: () => id, now: () => dayAt(days).toISOString() };
  await startCheckin(db, memberId, false, deps);
  await addMessage(db, id, { role: 'user', text: `Answer for ${id}` }, { ...deps, newId: () => `m-${id}-1` });
  if (light !== null) await finishCheckin(db, id, suggestion(light), deps);
  return id;
}

const routes = {
  ...tabRoutes,
  'result/[checkinId]': () => <NativeText>Result stand-in</NativeText>,
  'chat/[memberId]': () => <NativeText>Chat stand-in</NativeText>,
};

async function openHistory() {
  await renderScreens(routes, '/history');
  await screen.findByRole('header', { name: 'Your health story.' });
}

const rows = () => screen.queryAllByTestId('history-row');

async function longPressRow(index = 0) {
  const found = await screen.findAllByTestId('history-row');
  await fireEvent(found[index], 'longPress');
  await screen.findByText('Delete this check-in?');
}

const typeWord = (text: string) => fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), text);
const deleteButton = () => screen.getByRole('button', { name: 'Delete' });

beforeEach(async () => {
  db = await freshDb();
  await saveMember(db, member({ id: 'papa', name: 'Papa', face: 2 }));
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('isDeleteWord', () => {
  it.each([
    ['DELETE', true],
    [' delete ', true],
    ['Delete', true],
    ['HATAO', true],
    ['hatao ', true],
    ['हटाएँ', true],
    ['हटाएं', true],
    ['हटा', false],
    ['DELET', false],
    ['DELETE!', false],
    ['', false],
  ])('isDeleteWord(%j) is %s', (typed, expected) => {
    expect(isDeleteWord(typed)).toBe(expected);
  });
});

describe('History: delete a check-in', () => {
  it('long-pressing a row opens the sheet; "Delete" is disabled until DELETE is typed', async () => {
    await checkin('papa', 1, 'green');
    await openHistory();

    await longPressRow();

    expect(screen.getByText('Type DELETE to confirm')).toBeOnTheScreen();
    expect(deleteButton()).toBeDisabled();
    await typeWord('DELET');
    expect(deleteButton()).toBeDisabled();
    await typeWord(' delete ');
    expect(deleteButton()).toBeEnabled();
  });

  it('typing DELETE and confirming removes the row and shows "Check-in deleted"', async () => {
    const keep = await checkin('papa', 1, 'green');
    const gone = await checkin('papa', 2, 'red');
    await openHistory();
    await screen.findAllByTestId('history-row');
    expect(rows()).toHaveLength(2);

    // Newest first: the second row is the older check-in.
    await longPressRow(1);
    await typeWord('DELETE');
    await fireEvent.press(deleteButton());

    expect(await screen.findByText('Check-in deleted')).toBeOnTheScreen();
    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(await getCheckin(db, gone)).toBeNull();
    expect(await messagesFor(db, gone)).toEqual([]);
    expect(await getCheckin(db, keep)).not.toBeNull();
    await waitFor(() => expect(screen.queryByText('Delete this check-in?')).not.toBeOnTheScreen());
  });

  it('Keep it leaves the row', async () => {
    const id = await checkin('papa', 1, 'green');
    await openHistory();
    await longPressRow();
    await typeWord('DELETE');

    await fireEvent.press(screen.getByRole('button', { name: 'Keep it' }));

    await waitFor(() => expect(screen.queryByText('Delete this check-in?')).not.toBeOnTheScreen());
    expect(rows()).toHaveLength(1);
    expect(await getCheckin(db, id)).not.toBeNull();
  });

  it('starts with an empty box each time the sheet opens', async () => {
    await checkin('papa', 1, 'green');
    await openHistory();
    await longPressRow();
    await typeWord('DELETE');
    await fireEvent.press(screen.getByRole('button', { name: 'Keep it' }));
    await waitFor(() => expect(screen.queryByText('Delete this check-in?')).not.toBeOnTheScreen());

    await longPressRow();

    expect(screen.getByLabelText('Type DELETE to confirm').props.value).toBe('');
    expect(deleteButton()).toBeDisabled();
  });

  it('a failed delete shows the error inside the sheet', async () => {
    const id = await checkin('papa', 1, 'green');
    await openHistory();
    await longPressRow();
    await typeWord('DELETE');
    jest.spyOn(db, 'tx').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(deleteButton());

    expect(await screen.findByText('Not deleted. Please try again.')).toBeOnTheScreen();
    expect(screen.getByText('Delete this check-in?')).toBeOnTheScreen();
    expect(rows()).toHaveLength(1);
    expect(screen.queryByText('Check-in deleted')).not.toBeOnTheScreen();
    expect(await getCheckin(db, id)).not.toBeNull();
  });

  it('deleting the only row says there are none yet', async () => {
    await checkin('papa', 1, 'green');
    await openHistory();
    await longPressRow();
    await typeWord('DELETE');

    await fireEvent.press(deleteButton());

    expect(await screen.findByText('No check-ins yet.')).toBeOnTheScreen();
    expect(rows()).toHaveLength(0);
  });

  it('can delete a check-in that is still open', async () => {
    const id = await checkin('papa', 1, null);
    await openHistory();
    await longPressRow();
    await typeWord('delete');

    await fireEvent.press(deleteButton());

    expect(await screen.findByText('No check-ins yet.')).toBeOnTheScreen();
    expect(await getCheckin(db, id)).toBeNull();
  });

  it('the row offers a "Delete" accessibility action that opens the same sheet', async () => {
    await checkin('papa', 1, 'green');
    await openHistory();
    const [row] = await screen.findAllByTestId('history-row');
    expect(row.props.accessibilityActions).toEqual([{ name: 'delete', label: 'Delete' }]);

    await act(async () => {
      row.props.onAccessibilityAction({ nativeEvent: { actionName: 'delete' } });
    });

    expect(await screen.findByText('Delete this check-in?')).toBeOnTheScreen();
  });
});
