// The Care chat tab: "Who is unwell?" with the same big faces as the Family screen. One tap on a
// face opens a care chat about that person. The chat itself is tested in careChat.test.tsx, so a
// stand-in route takes its place here and the tests check where the tap sent the user.

import { Text as NativeText } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { member } from '../db/fixtures';
import { closeDb, freshDb } from './currentDb';
import { renderScreens, tabRoutes } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);

let db: OpenDb;

function ChatStandIn() {
  const { memberId } = useLocalSearchParams<{ memberId?: string }>();
  return <NativeText>{`Chat stand-in for ${memberId}`}</NativeText>;
}
function EditorStandIn() {
  return <NativeText>Editor stand-in</NativeText>;
}

function PrescriptionStandIn() {
  return <NativeText>Prescription stand-in</NativeText>;
}

const routes = {
  ...tabRoutes,
  'chat/[memberId]': ChatStandIn,
  'member/edit': EditorStandIn,
  'prescription/new': PrescriptionStandIn,
};

const renderChatTab = () => renderScreens(routes, '/chat');

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Care chat tab', () => {
  it('asks who is unwell and says what to do, in one language', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62, face: 2 }));
    await renderChatTab();

    expect(await screen.findByRole('header', { name: 'Who is unwell?' })).toBeOnTheScreen();
    expect(screen.getByText('Tap a face to start talking.')).toBeOnTheScreen();
    expect(screen.queryByText('Kiski tabiyat theek nahi hai?')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Care chat' })).toBeSelected();
  });

  it('shows a big face for each family member, and nothing to add', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62, face: 2, conditions: ['Diabetes'] }));
    await saveMember(db, member({ id: 'dadi', name: 'Dadi', age: 84, face: 7 }));
    await saveMember(db, member({ id: 'aarav', name: 'Aarav', age: 7, face: 0, kind: 'Child' }));
    await renderChatTab();

    expect(await screen.findByRole('button', { name: 'Papa, 62 years, Diabetes' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Dadi, 84 years' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Aarav, 7 years' })).toBeOnTheScreen();
    expect(screen.queryByText('Add a family member')).not.toBeOnTheScreen();
  });

  it('does not offer someone who has died', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62 }));
    await saveMember(db, member({ id: 'dadi', name: 'Dadi', age: 84, passedAway: true }));
    await renderChatTab();

    expect(await screen.findByRole('button', { name: /^Papa/ })).toBeOnTheScreen();
    expect(screen.queryByText('Dadi')).not.toBeOnTheScreen();
  });

  it('tells a screen reader that a tap opens a care chat, not their page', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62, face: 2 }));
    await renderChatTab();

    const tile = await screen.findByRole('button', { name: /^Papa/ });

    expect(tile.props.accessibilityHint).toBe('Starts a care chat about them.');
  });

  it('opens a care chat about the person tapped', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62, face: 2 }));
    await saveMember(db, member({ id: 'dadi', name: 'Dadi', age: 84, face: 7 }));
    await renderChatTab();

    await fireEvent.press(await screen.findByRole('button', { name: /^Dadi/ }));

    await waitFor(() => expect(screen).toHavePathname('/chat/dadi'));
    expect(await screen.findByText('Chat stand-in for dadi')).toBeOnTheScreen();
  });

  it('opens the chat for an id with characters that need escaping', async () => {
    await saveMember(db, member({ id: 'a b/c', name: 'Nani', age: 80, face: 3 }));
    await renderChatTab();

    await fireEvent.press(await screen.findByRole('button', { name: /^Nani/ }));

    expect(await screen.findByText('Chat stand-in for a b/c')).toBeOnTheScreen();
  });
});

describe('Care chat tab: adding a prescription', () => {
  it('shows "Add a prescription" when there is at least one member, and it opens /prescription/new', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62, face: 2 }));
    await renderChatTab();

    const button = await screen.findByRole('button', { name: 'Add a prescription' });
    expect(screen.getByText('From a past doctor visit')).toBeOnTheScreen();

    await fireEvent.press(button);

    await waitFor(() => expect(screen).toHavePathname('/prescription/new'));
    expect(await screen.findByText('Prescription stand-in')).toBeOnTheScreen();
  });

  it('is not offered while nobody has been added', async () => {
    await renderChatTab();

    await screen.findByText('Nobody added yet');
    expect(screen.queryByRole('button', { name: 'Add a prescription' })).not.toBeOnTheScreen();
  });
});

describe('Care chat tab: nobody added yet', () => {
  it('says so and links to adding someone', async () => {
    await renderChatTab();

    expect(await screen.findByText('Nobody added yet')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /years/ })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Add a family member' }));

    await waitFor(() => expect(screen).toHavePathname('/member/edit'));
    expect(await screen.findByText('Editor stand-in')).toBeOnTheScreen();
  });

  it('shows neither the empty message nor the faces while the family is still being read', async () => {
    jest.spyOn(db, 'all').mockReturnValue(new Promise(() => undefined));
    await renderChatTab();

    expect(screen.getByRole('header', { name: 'Who is unwell?' })).toBeOnTheScreen();
    expect(screen.queryByText('Nobody added yet')).not.toBeOnTheScreen();
  });

  it('says plainly when the family cannot be read, and tries again', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62, face: 2 }));
    jest.spyOn(db, 'all').mockRejectedValueOnce(new Error('SQLITE_IOERR'));
    await renderChatTab();

    expect(await screen.findByText('Your family list could not open.')).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('button', { name: /^Papa/ })).toBeOnTheScreen();
  });
});
