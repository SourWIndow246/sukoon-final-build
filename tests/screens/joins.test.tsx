// Where one screen hands over to the next. Every page here is the app's own, with nothing standing in for
// it, so these tests go the way a person goes: from the tree into the form and back, and from a check-in in
// a list into its own chat. Only the network and the phone itself are left out.

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import CareChatRoute from '../../app/chat/[memberId]';
import FamilyTreeRoute from '../../app/family-tree';
import MemberPage from '../../app/member/[id]';
import MemberEdit from '../../app/member/edit';
import ResultRoute from '../../app/result/[checkinId]';
import { addMessage, finishCheckin, listCheckins, setComplaint, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { getMember, listMembers, saveMember } from '../../src/db/members';
import { setSetting } from '../../src/db/settings';
import type { Light } from '../../src/domain/types';
import { member, suggestion } from '../db/fixtures';
import { resetFiles } from '../export/fakeFileSystem';
import { closeDb, freshDb } from './currentDb';
import { renderScreens, tabRoutes } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('../../src/ai/careChatClient', () => ({ sendCareChat: jest.fn() }));
jest.mock('../../src/auth/supabase', () => ({ getSupabase: jest.fn(() => null), readCachedUserId: jest.fn(async () => null) }));
// The native module behind randomUUID does not exist under Jest, so Node's stands in.
jest.mock('expo-crypto', () => ({
  randomUUID: () => (jest.requireActual('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const routes = {
  ...tabRoutes,
  'family-tree': FamilyTreeRoute,
  'chat/[memberId]': CareChatRoute,
  'member/[id]': MemberPage,
  'member/edit': MemberEdit,
  'result/[checkinId]': ResultRoute,
};

let db: OpenDb;

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));

beforeEach(async () => {
  resetFiles();
  db = await freshDb();
  await setSetting(db, 'language', 'English');
  await saveMember(db, member({ id: 'papa', name: 'Papa', age: 52, relation: 'Papa', gender: 'Male', face: 2 }));
  await saveMember(db, member({ id: 'isha', name: 'Isha', age: 21, relation: 'Self', gender: 'Female', face: 3, parentIds: ['papa'] }));
  await setSetting(db, 'selfId', 'isha');
});
afterEach(closeDb);

/** Tap someone on the tree and wait until their sheet has been up long enough to be used. */
async function openPerson(id: string) {
  await fireEvent.press(await screen.findByTestId(`tree-person-${id}`));
  await screen.findByTestId('sheet-panel');
  await act(async () => {
    jest.advanceTimersByTime(800);
  });
}

describe('a relative added from the tree', () => {
  /** From the sheet of `id`, add `name` as `tile`; the form opens already knowing how they belong. */
  async function add(id: string, tile: string, lead: string, name: string, age: string) {
    await renderScreens(routes, '/family');
    await openPerson(id);
    await press(tile);
    await at('/member/edit');
    expect(await screen.findByText(lead)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Name'), name);
    await fireEvent.changeText(screen.getByLabelText('Age'), age);
    await press('Save');
    await at('/family');
    const added = (await listMembers(db)).find((one) => one.name === name);
    expect(added).toBeDefined();
    // Back on the tree, which now has them on it.
    expect(await screen.findByTestId(`tree-person-${added?.id}`)).toBeOnTheScreen();
    return added!;
  }

  it('as a parent is that person\'s parent', async () => {
    const dadi = await add('papa', 'Add for Papa: Parent', 'Parent of Papa', 'Savitri', '78');
    expect((await getMember(db, 'papa'))?.parentIds).toEqual([dadi.id]);
  });

  it('as a partner is joined both ways', async () => {
    const mummy = await add('papa', 'Add for Papa: Partner', 'Partner: Papa', 'Meena', '48');
    expect(mummy.partnerIds).toEqual(['papa']);
    expect((await getMember(db, 'papa'))?.partnerIds).toEqual([mummy.id]);
  });

  it('as a brother or sister has the same parents', async () => {
    const aarav = await add('isha', 'Add for Isha: Brother or sister', 'Brother or sister of Isha', 'Aarav', '12');
    expect(aarav.parentIds).toEqual(['papa']);
  });

  it('as a child has them as a parent', async () => {
    const tara = await add('isha', 'Add for Isha: Child', 'Child of Isha', 'Tara', '1');
    expect(tara.parentIds).toEqual(['isha']);
  });
});

it('what runs in the family opens the tree at that person, with the condition shown', async () => {
  await saveMember(db, { ...(await getMember(db, 'papa'))!, conditions: ['Diabetes'] });
  await renderScreens(routes, '/member/isha');
  await press('See it in the family tree');

  await at('/family-tree');
  expect(await screen.findByTestId('tree-person-isha')).toBeOnTheScreen();
  expect(screen.getByText(/^Diabetes is noted for Papa\. It is in the family of Isha\./)).toBeOnTheScreen();
  await openPerson('papa');
  await press('Open page');
  await at('/member/papa');
});

describe('a check-in in a list', () => {
  async function checkin(id: string, complaint: string, day: number, light: Light | null = null, memberId = 'papa') {
    const deps = { newId: () => id, now: () => new Date(Date.now() - day * 24 * 60 * 60 * 1000).toISOString() };
    await startCheckin(db, memberId, true, deps);
    await addMessage(db, id, { role: 'assistant', text: `What is troubling ${memberId}?` }, { ...deps, newId: () => `${id}-1` });
    await addMessage(db, id, { role: 'user', text: complaint }, { ...deps, newId: () => `${id}-2` });
    await setComplaint(db, id, complaint);
    if (light !== null) await finishCheckin(db, id, suggestion(light, { practice: true }), deps);
  }

  const lists = [
    ['Home', '/home', 'recent-checkin'],
    ['History', '/history', 'history-row'],
    ['the person\'s page', '/member/papa', 'checkin-row'],
  ] as const;

  /** The row that says `complaint`. */
  async function openRow(testID: string, complaint: string) {
    await screen.findAllByText(complaint);
    const row = screen.getAllByTestId(testID).find((one) => String(one.props.accessibilityLabel).includes(complaint));
    expect(row).toBeDefined();
    await fireEvent.press(row!);
  }

  it.each(lists)('from %s, an unfinished one opens its own chat, not the newest', async (_name, url, testID) => {
    await checkin('older', 'back pain', 3);
    await checkin('newer', 'a cough', 1);
    await renderScreens(routes, url);
    await openRow(testID, 'back pain');

    await at('/chat/papa');
    expect(await screen.findByText('“back pain”')).toBeOnTheScreen();
    expect(screen.queryByText('“a cough”')).toBeNull();
  });

  it.each(lists)('from %s, a finished one opens its result', async (_name, url, testID) => {
    await checkin('older', 'back pain', 3, 'yellow');
    await checkin('newer', 'a cough', 1, 'green');
    await renderScreens(routes, url);
    await openRow(testID, 'back pain');

    await at('/result/older');
    expect(screen).toHaveSearchParams({ checkinId: 'older', from: 'history' });
    expect(await screen.findByRole('header', { name: 'What to do' })).toBeOnTheScreen();
  });

  it('left unfinished goes on from the result page that has no result', async () => {
    await checkin('older', 'back pain', 3);
    await checkin('newer', 'a cough', 1);
    await renderScreens(routes, '/result/older');
    await press('Finish the chat');

    await at('/chat/papa');
    expect(await screen.findByText('“back pain”')).toBeOnTheScreen();
  });

  describe('about someone who has since died', () => {
    beforeEach(async () => {
      await checkin('open', 'back pain', 3);
      const papa = await getMember(db, 'papa');
      await saveMember(db, { ...papa!, passedAway: true });
    });

    it.each(lists.slice(1))('from %s, can be read and is never carried on', async (_name, url, testID) => {
      await renderScreens(routes, url);
      await screen.findAllByText('back pain');
      expect(screen.getByTestId(testID).props.accessibilityHint).toBe('Opens the chat to read it');
      await openRow(testID, 'back pain');

      await at('/chat/papa');
      expect(await screen.findByLabelText('You: back pain')).toBeOnTheScreen();
      expect(screen.getByText('You can read this check-in here. Papa is in our memory, so it does not go on.')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Start a new check-in' })).toBeNull();
      expect(screen.queryByTestId('composer-input')).toBeNull();
      expect(await listCheckins(db)).toHaveLength(1);
    });

    it('is not offered to be finished on the result page', async () => {
      await renderScreens(routes, '/result/open');
      expect(await screen.findByRole('button', { name: 'Read the chat' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Finish the chat' })).toBeNull();
      // Nobody is unwell here now.
      expect(screen.queryByRole('button', { name: 'Call 112' })).toBeNull();
    });
  });
});
