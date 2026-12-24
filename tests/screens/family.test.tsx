// The Family tab: the living tree, the same family as a list, and what can be done for one person.
// The real screen under real navigation, with a real in-memory database. The pages it opens are
// stand-ins, so these tests check where it sent the user.

import { AccessibilityInfo, Text as NativeText } from 'react-native';
import { useRouter } from 'expo-router';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { testRouter } from 'expo-router/testing-library';

import Family from '../../app/(tabs)/family';
import { startCheckin, addMessage } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { getMember, listMembers, saveMember } from '../../src/db/members';
import { addPrescription } from '../../src/db/prescriptions';
import { getSetting } from '../../src/db/settings';
import { useTheme } from '../../src/theme/ThemeProvider';
import { ids, member } from '../db/fixtures';
import { deleted, files, resetFiles, stuck } from '../export/fakeFileSystem';
import { closeDb, freshDb } from './currentDb';
import { layoutIn, renderScreens } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);

let db: OpenDb;

/** The editor can "save" someone and go back, as the real one does. */
function EditorStandIn() {
  const router = useRouter();
  return (
    <NativeText
      onPress={async () => {
        await saveMember(db, member({ id: 'nani', name: 'Shanta', age: 71, relation: 'Nani' }));
        router.back();
      }}
    >
      Save Shanta and go back
    </NativeText>
  );
}
const MemberStandIn = () => <NativeText>Member page stand-in</NativeText>;

const routes = { family: Family, 'member/edit': EditorStandIn, 'member/[id]': MemberStandIn };
const renderFamily = () => renderScreens(routes, '/family');

const on = (id: string) => `tree-person-${id}`;

/** Three generations: Vinod and Kamla, Rajesh and Meena, Isha ("you") and Aarav. */
async function seed() {
  await saveMember(db, member({ id: 'vinod', name: 'Vinod', age: 78, relation: 'Dada', face: 6, conditions: ['Diabetes'] }));
  await saveMember(db, member({ id: 'kamla', name: 'Kamla', age: 74, relation: 'Dadi', face: 7, partnerIds: ['vinod'] }));
  await saveMember(db, member({ id: 'rajesh', name: 'Rajesh', age: 52, relation: 'Papa', face: 2, parentIds: ['vinod', 'kamla'] }));
  await saveMember(db, member({ id: 'meena', name: 'Meena', age: 48, relation: 'Mummy', face: 5, partnerIds: ['rajesh'] }));
  await saveMember(db, member({ id: 'isha', name: 'Isha', age: 21, relation: 'Self', face: 3, parentIds: ['rajesh', 'meena'] }));
  await saveMember(db, member({ id: 'aarav', name: 'Aarav', age: 12, relation: 'Brother', kind: 'Child', face: 0, parentIds: ['rajesh', 'meena'] }));
}

/** Tap someone on the tree and wait until their sheet has been up long enough to be used. */
async function openPerson(id: string) {
  await fireEvent.press(await screen.findByTestId(on(id)));
  const panel = await screen.findByTestId('sheet-panel');
  await act(async () => {
    jest.advanceTimersByTime(800);
  });
  return panel;
}

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('nobody added yet', () => {
  it('invites the first person, and opens the form', async () => {
    await renderFamily();

    expect(await screen.findByRole('header', { name: 'Every family tree starts with one leaf' })).toBeOnTheScreen();
    expect(screen.queryByTestId('tree-window')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add a family member' })).toBeNull(); // one way in, not two
    await fireEvent.press(screen.getByRole('button', { name: 'Add your first family member' }));
    await waitFor(() => expect(screen).toHavePathname('/member/edit'));
  });

  it('does not say so while the family is still being read', async () => {
    jest.spyOn(db, 'all').mockReturnValue(new Promise(() => undefined));
    await renderFamily();
    expect(screen.getByRole('header', { name: 'Our family' })).toBeOnTheScreen();
    expect(screen.queryByText('Add your first family member')).toBeNull();
  });
});

describe('when the family cannot be read', () => {
  it('says so, and recovers on Try again', async () => {
    await seed();
    const failing = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await renderFamily();

    expect(await screen.findByText('We could not open your family list.')).toBeOnTheScreen();
    expect(screen.queryByText('Add your first family member')).toBeNull();
    failing.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId(on('isha'))).toBeOnTheScreen();
  });
});

describe('when the family cannot be read again', () => {
  it.each(['Tree', 'List'])('keeps what it had, says it may be old, and recovers on Try again (%s)', async (view) => {
    await seed();
    await renderFamily();
    await fireEvent.press(await screen.findByRole('button', { name: view }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add a family member' }));
    await screen.findByText('Save Shanta and go back');
    await saveMember(db, member({ id: 'nani', name: 'Shanta', age: 71, relation: 'Nani' }));
    const failing = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await testRouter.back('/family');
    await waitFor(() => expect(screen).toHavePathname('/family'));

    expect(await screen.findByText('We could not read your family again. This may be out of date.')).toBeOnTheScreen();
    expect(screen.getByText('6 people, 3 generations')).toBeOnTheScreen();
    failing.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('7 people, 3 generations')).toBeOnTheScreen();
    expect(screen.queryByText(/^We could not read/)).toBeNull();
  });
});

describe('the tree', () => {
  it('opens with everybody near, a face and a name plate each, and says how big the family is', async () => {
    await seed();
    await renderFamily();

    const isha = await screen.findByTestId(on('isha'));
    expect(within(isha).getByText('Isha')).toBeOnTheScreen();
    expect(within(isha).getByText('You')).toBeOnTheScreen();
    expect(within(isha).getByTestId('leaf-avatar', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('6 people, 3 generations')).toBeOnTheScreen();
    expect(screen.getAllByTestId('tree-square', { includeHiddenElements: true }).length).toBeGreaterThan(0);
  });

  it('says who someone belongs to when it is read out', async () => {
    await seed();
    await renderFamily();
    const rajesh = await screen.findByTestId(on('rajesh'));
    expect(rajesh.props.accessibilityLabel).toBe('Rajesh. Papa, 52 years. Child of Vinod and Kamla. Partner: Meena. Parent of Isha and Aarav');
  });

  it('has buttons for bigger, smaller, the whole tree and finding yourself', async () => {
    await seed();
    await renderFamily();
    await screen.findByTestId(on('isha'));
    for (const name of ['Bigger', 'Smaller', 'Show the whole tree', 'Find me']) expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  });

  it('opens the form from Add', async () => {
    await seed();
    await renderFamily();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a family member' }));
    await waitFor(() => expect(screen).toHavePathname('/member/edit'));
  });

  it('shows someone just added when the user comes back', async () => {
    await seed();
    await renderFamily();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a family member' }));
    await fireEvent.press(await screen.findByText('Save Shanta and go back'));
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await screen.findByTestId(on('nani'))).toBeOnTheScreen();
    expect(screen.getByText('Not linked yet', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('7 people, 3 generations')).toBeOnTheScreen();
  });

  it('grows in once, and remembers that it did', async () => {
    await seed();
    await renderFamily();
    await screen.findByTestId(on('isha'));
    await act(async () => undefined);
    expect(await getSetting(db, 'treeSeen')).toMatch(/^6-/);
  });

  it('says how to go on when there is only one person', async () => {
    await saveMember(db, member({ id: 'a', name: 'Asha' }));
    await renderFamily();
    expect(await screen.findByText('Tap Asha to add a parent, a partner or a child.')).toBeOnTheScreen();
    expect(screen.getByText('1 person')).toBeOnTheScreen();
  });

  it('says how to join people when nobody is linked', async () => {
    await saveMember(db, member({ id: 'a', name: 'Asha' }));
    await saveMember(db, member({ id: 'b', name: 'Bina' }));
    await renderFamily();
    expect(await screen.findByText(/^To join people, tap someone/)).toBeOnTheScreen();
  });

  it('speaks Hindi all through', async () => {
    await seed();
    await renderScreens({ ...routes, _layout: layoutIn('Hindi') }, '/family');
    expect(await screen.findByRole('header', { name: 'हमारा परिवार' })).toBeOnTheScreen();
    expect(screen.getByText('6 लोग, 3 पीढ़ियाँ')).toBeOnTheScreen();
    expect(within(await screen.findByTestId(on('kamla'))).getByText('दादी')).toBeOnTheScreen();
  });
});

describe('one person', () => {
  beforeEach(seed);

  it('opens a sheet with who they are, and their page', async () => {
    await renderFamily();
    const panel = await openPerson('rajesh');
    expect(within(panel).getByRole('header', { name: 'Rajesh' })).toBeOnTheScreen();
    expect(within(panel).getByText('Child of Vinod and Kamla')).toBeOnTheScreen();
    await fireEvent.press(within(panel).getByRole('button', { name: 'Open page' }));
    await waitFor(() => expect(screen).toHavePathname('/member/rajesh'));
  });

  it('opens the form for them with Edit', async () => {
    await renderFamily();
    const panel = await openPerson('rajesh');
    await fireEvent.press(within(panel).getByRole('button', { name: 'Edit' }));
    await waitFor(() => expect(screen).toHavePathname('/member/edit'));
    expect(screen).toHaveSearchParams({ id: 'rajesh' });
  });

  it.each([
    ['Parent', 'parent'],
    ['Partner', 'partner'],
    ['Brother or sister', 'sibling'],
    ['Child', 'child'],
  ])('adds a relative: %s', async (label, link) => {
    await renderFamily();
    const panel = await openPerson('isha');
    await fireEvent.press(within(panel).getByRole('button', { name: `Add for Isha: ${label}` }));
    await waitFor(() => expect(screen).toHavePathname('/member/edit'));
    expect(screen).toHaveSearchParams({ relativeOf: 'isha', link });
  });

  it('asks for a parent first when a brother or sister could not be joined', async () => {
    await renderFamily();
    const panel = await openPerson('vinod');
    expect(within(panel).getByRole('button', { name: 'Add for Vinod: Brother or sister' })).toBeDisabled();
    expect(within(panel).getByText(/^Add a parent first/)).toBeOnTheScreen();
  });

  it('keeps the sheet when a shaky double tap lands behind it', async () => {
    await renderFamily();
    await fireEvent.press(await screen.findByTestId(on('isha')));
    await fireEvent.press(await screen.findByTestId('sheet-backdrop', { includeHiddenElements: true }));
    await act(async () => {
      jest.advanceTimersByTime(800);
    });
    expect(screen.getByTestId('sheet-panel')).toBeOnTheScreen();
  });

  it('leaves relatives lit after the sheet, until everyone is shown again', async () => {
    await renderFamily();
    await openPerson('isha');
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(await screen.findByText('Isha and relatives')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Show everyone' }));
    expect(screen.queryByText('Isha and relatives')).toBeNull();
  });

  it('can say who is "you" when nobody is', async () => {
    await saveMember(db, member({ id: 'isha', name: 'Isha', age: 21, relation: 'Sister', parentIds: ['rajesh', 'meena'] }));
    await renderFamily();
    await fireEvent.press(await screen.findByRole('button', { name: 'Find me' }));
    expect(await screen.findByText(/^Tap your own face/)).toBeOnTheScreen();
    const panel = await openPerson('isha');
    await fireEvent.press(within(panel).getByRole('button', { name: 'This is me' }));
    expect(await screen.findByText('The tree now opens at you.')).toBeOnTheScreen();
    expect(await getSetting(db, 'selfId')).toBe('isha');
    await waitFor(() => expect(within(screen.getByTestId(on('isha'))).getByText('You')).toBeOnTheScreen());
  });
});

describe('a condition', () => {
  beforeEach(async () => {
    await seed();
    await saveMember(db, member({ id: 'meena', name: 'Meena', age: 48, relation: 'Mummy', face: 5, partnerIds: ['rajesh'], familyFlags: ['thyroid'] }));
  });

  it('runs up the tree from who has it, and says so in one plain sentence', async () => {
    await renderFamily();
    await fireEvent.press(await screen.findByRole('button', { name: 'Diabetes' }));

    expect(
      await screen.findByText('Diabetes is noted for Vinod. It is in the family of Rajesh, Isha and Aarav. Tell your doctor about family history.'),
    ).toBeOnTheScreen();
    const vinod = screen.getByTestId(on('vinod'));
    expect(within(vinod).getByText('Has it')).toBeOnTheScreen();
    expect(within(vinod).getByTestId('leaf-ring-has', { includeHiddenElements: true })).toBeTruthy();
    const isha = screen.getByTestId(on('isha'));
    expect(within(isha).getByText('In the family')).toBeOnTheScreen();
    expect(within(isha).getByTestId('leaf-ring-family', { includeHiddenElements: true })).toBeTruthy();
    expect(within(screen.getByTestId(on('kamla'))).getByText('Dadi')).toBeOnTheScreen();
    expect(screen.getByTestId('tree-sap', { includeHiddenElements: true })).toBeTruthy();
  });

  it('is put away by choosing it again, and only offers what is noted', async () => {
    await renderFamily();
    await fireEvent.press(await screen.findByRole('button', { name: 'Diabetes' }));
    await screen.findByText(/^Diabetes is noted/);
    await fireEvent.press(screen.getByRole('button', { name: 'Diabetes' }));
    expect(screen.queryByText(/^Diabetes is noted/)).toBeNull();
    expect(screen.queryByTestId('tree-sap', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancer' })).toBeNull();
  });

  it('keeps "has it" apart from a note that it runs in the family', async () => {
    await renderFamily();
    await fireEvent.press(await screen.findByRole('button', { name: 'Thyroid' }));
    expect(await screen.findByText(/^Thyroid is in the family of Meena\./)).toBeOnTheScreen();
    expect(screen.queryByText('Has it')).toBeNull();
  });
});

describe('the list', () => {
  it('says the same as headings and sentences', async () => {
    await seed();
    await renderFamily();
    await fireEvent.press(await screen.findByRole('button', { name: 'List' }));

    const list = await screen.findByTestId('tree-list');
    for (const name of ['Grandparents’ generation', 'Parents’ generation', 'Your generation']) {
      expect(within(list).getByRole('header', { name })).toBeOnTheScreen();
    }
    const row = screen.getByTestId('tree-row-rajesh');
    expect(row.props.accessibilityLabel).toBe('Rajesh. Papa, 52 years. Child of Vinod and Kamla. Partner: Meena. Parent of Isha and Aarav');
    await fireEvent.press(within(list).getByRole('button', { name: 'Diabetes' }));
    expect(await within(row).findByText('Diabetes: In the family')).toBeOnTheScreen();
    await fireEvent.press(row);
    expect(within(await screen.findByTestId('sheet-panel')).getByRole('button', { name: 'Open page' })).toBeOnTheScreen();
  });

  it('comes first with a screen reader, and the tree can still be chosen', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValueOnce(true);
    await seed();
    await renderFamily();
    expect(await screen.findByTestId('tree-list')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tree' }));
    expect(await screen.findByTestId('tree-window')).toBeOnTheScreen();
  });

  function BigText() {
    const { setEasyReading, easyReading } = useTheme();
    return easyReading ? <Family /> : <NativeText onPress={() => setEasyReading(true)}>Easy</NativeText>;
  }

  it('comes first with Easy reading', async () => {
    await seed();
    await renderScreens({ ...routes, family: BigText }, '/family');
    await fireEvent.press(screen.getByText('Easy'));
    expect(await screen.findByTestId('tree-list')).toBeOnTheScreen();
    expect(screen.queryByTestId('tree-backdrop', { includeHiddenElements: true })).toBeNull();
    // The whole words on the button, now that it has the width.
    expect(screen.getByText('Add a family member')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add a family member' })).toHaveStyle({ minHeight: 56 });
  });

  it('gives the tree its room with Easy reading: a heading of one row, and what is under the tree scrolls', async () => {
    await seed();
    await renderScreens({ ...routes, family: BigText }, '/family');
    await fireEvent.press(screen.getByText('Easy'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Tree' }));

    expect(screen.queryByText('6 people, 3 generations')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add a family member' })).toHaveStyle({ minHeight: 56 });
    expect(screen.getByTestId('tree-stage')).toHaveStyle({ flexShrink: 0, flexGrow: 1 });
    expect(screen.getByTestId('tree-panel')).toHaveStyle({ flexShrink: 1, flexGrow: 0 });

    // One chip among the conditions, where there is no room for a line about who is lit.
    await openPerson('isha');
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    const all = await within(screen.getByTestId('tree-panel')).findByRole('button', { name: 'Show everyone' });
    expect(screen.queryByText('Isha and relatives')).toBeNull();
    await fireEvent.press(all);
    expect(screen.queryByRole('button', { name: 'Show everyone' })).toBeNull();
  });
});

describe('taking someone out', () => {
  const PHOTO = 'file:///data/document/prescriptions/rajesh.jpg';
  const OTHER = 'file:///data/document/prescriptions/meena.jpg';

  beforeEach(async () => {
    await seed();
    resetFiles();
    files.add(PHOTO);
    files.add(OTHER);
    const deps = { newId: ids('rx'), now: () => '2026-10-29T10:00:00.000Z' };
    const rx = (memberId: string, photoPath: string) => ({ memberId, visitDate: '2026-10-12', doctor: '', medicines: [], notes: '', photoPath });
    await addPrescription(db, rx('rajesh', PHOTO), deps);
    await addPrescription(db, rx('meena', OTHER), deps);
    const chat = { newId: ids('c'), now: () => '2026-10-29T10:00:00.000Z' };
    const checkin = await startCheckin(db, 'rajesh', false, chat);
    await addMessage(db, checkin, { role: 'user', text: 'Fever' }, chat);
  });

  async function askToRemove(id = 'rajesh') {
    await renderFamily();
    const panel = await openPerson(id);
    await fireEvent.press(within(panel).getByRole('button', { name: 'Remove from family' }));
    return screen.findByLabelText('Type DELETE to remove them');
  }

  it('says exactly what goes and what the others lose, and waits for the word', async () => {
    const box = await askToRemove();
    expect(screen.getByRole('header', { name: 'Remove Rajesh?' })).toBeOnTheScreen();
    expect(
      await screen.findByText('This deletes their page, 1 check-in and 1 prescription with its photo from this phone. It cannot be undone.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Isha’s family history will no longer include Vinod.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Yes, remove' })).toBeDisabled();
    await fireEvent.changeText(box, 'delete');
    expect(screen.getByRole('button', { name: 'Yes, remove' })).toBeEnabled();
    expect(await getMember(db, 'rajesh')).not.toBeNull();
  });

  it.each(['checkins', 'prescriptions'])('never says they have no records when the %s cannot be read', async (table) => {
    const all = db.all.bind(db);
    jest.spyOn(db, 'all').mockImplementation(((sql: string, ...rest: never[]) =>
      new RegExp(`from ${table}`, 'i').test(sql) ? Promise.reject(new Error('locked')) : all(sql, ...rest)) as never);
    await fireEvent.changeText(await askToRemove(), 'DELETE');
    expect(
      await screen.findByText('This deletes their page and all their check-ins, prescriptions and photos from this phone. It cannot be undone.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Yes, remove' })).toBeEnabled();
  });

  it('does not remove them before it has said what goes', async () => {
    const all = db.all.bind(db);
    jest.spyOn(db, 'all').mockImplementation(((sql: string, ...rest: never[]) =>
      /from checkins/i.test(sql) ? new Promise(() => undefined) : all(sql, ...rest)) as never);
    await fireEvent.changeText(await askToRemove(), 'DELETE');
    expect(screen.getByRole('button', { name: 'Yes, remove' })).toBeDisabled();
  });

  it('removes them with their records and photos, and tells the user', async () => {
    await fireEvent.changeText(await askToRemove(), 'DELETE');
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, remove' }));

    expect(await screen.findByText('Rajesh removed')).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId(on('rajesh'))).toBeNull());
    expect((await listMembers(db)).map((m) => m.id)).not.toContain('rajesh');
    expect(await db.all('SELECT id FROM checkins')).toEqual([]);
    expect(deleted).toEqual([PHOTO]);
    expect(files.has(OTHER)).toBe(true); // somebody else's photo is left alone
  });

  it('still removes them when a photo file will not go', async () => {
    stuck.add(PHOTO);
    await fireEvent.changeText(await askToRemove(), 'DELETE');
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, remove' }));
    expect(await screen.findByText('Rajesh removed')).toBeOnTheScreen();
  });

  it('says so and keeps everything when it fails', async () => {
    await fireEvent.changeText(await askToRemove(), 'DELETE');
    jest.spyOn(db, 'tx').mockRejectedValue(new Error('disk full'));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, remove' }));
    expect(await screen.findByText('Could not remove Rajesh. Please try again.')).toBeOnTheScreen();
    expect(deleted).toEqual([]);
    expect(await getMember(db, 'rajesh')).not.toBeNull();
  });

  it('goes back when the user changes their mind', async () => {
    await askToRemove();
    await fireEvent.press(screen.getByRole('button', { name: 'No, go back' }));
    expect(await screen.findByRole('button', { name: 'Open page' })).toBeOnTheScreen();
  });

  it('offers to keep someone who has died, in the tree and in family history', async () => {
    await askToRemove('vinod');
    await fireEvent.press(screen.getByRole('button', { name: 'Keep them in our memory' }));
    expect(await screen.findByText('Vinod stays in the tree, in our memory.')).toBeOnTheScreen();
    expect((await getMember(db, 'vinod'))?.passedAway).toBe(true);
    expect(await within(await screen.findByTestId(on('vinod'))).findByText('Dada, In our memory')).toBeOnTheScreen();
  });
});
