// The Family screen: the first thing a signed-in person sees. Runs the real screen under real
// expo-router navigation with a real in-memory database. The member editor and member page
// belong to later steps, so the tests stand in simple routes for them and check where the
// screen sent the user.

import { Text as NativeText } from 'react-native';
import { useRouter } from 'expo-router';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import Family from '../../app/(tabs)/family';
import Paywall from '../../app/paywall';
import { listMembers, saveMember } from '../../src/db/members';
import { setSetting } from '../../src/db/settings';
import { startCheckin } from '../../src/db/checkins';
import { addPrescription } from '../../src/db/prescriptions';
import type { OpenDb } from '../../src/db/Db';
import { ids, member } from '../db/fixtures';
import { deleted, files, resetFiles, stuck } from '../export/fakeFileSystem';
import { closeDb, freshDb } from './currentDb';
import { renderScreens } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);

let db: OpenDb;

// Stand-ins for the screens of Tasks 7 and 8. The editor can "save" someone and go back, which
// is how a member added there should appear on the Family screen when the user returns.
function EditorStandIn() {
  const router = useRouter();
  return (
    <>
      <NativeText>Editor stand-in</NativeText>
      <NativeText
        onPress={async () => {
          await saveMember(db, member({ id: 'dadi', name: 'Dadi', age: 78, face: 7 }));
          router.back();
        }}
      >
        Save Dadi and go back
      </NativeText>
    </>
  );
}
function TreeStandIn() {
  return <NativeText>Tree stand-in</NativeText>;
}
function MemberStandIn() {
  return <NativeText>Member page stand-in</NativeText>;
}

const routes = {
  family: Family,
  paywall: Paywall,
  'member/edit': EditorStandIn,
  'member/[id]': MemberStandIn,
  'family-tree': TreeStandIn,
};

async function renderFamily() {
  return renderScreens(routes, '/family');
}

async function addMembers(count: number) {
  for (let i = 1; i <= count; i++) {
    await saveMember(db, member({ id: `m${i}`, name: `Person ${i}`, age: 30 + i, face: i }));
  }
}

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  await closeDb();
});

describe('Family screen: heading', () => {
  it('asks who is not feeling well, with the Hindi line beneath', async () => {
    await renderFamily();

    expect(await screen.findByRole('header', { name: 'Who is not feeling well today?' })).toBeOnTheScreen();
    expect(screen.getByText('Aaj kiski tabiyat theek nahi?')).toBeOnTheScreen();
  });
});

describe('Family screen: nobody added yet', () => {
  it('invites the first family member and shows no pre-filled family', async () => {
    await renderFamily();

    expect(await screen.findByText('Add your first family member')).toBeOnTheScreen();
    expect(screen.queryByText(/free places left/)).not.toBeOnTheScreen();
  });

  it('opens the editor from the one big button', async () => {
    await renderFamily();

    await fireEvent.press(await screen.findByRole('button', { name: 'Add your first family member' }));

    await waitFor(() => expect(screen).toHavePathname('/member/edit'));
  });

  it('shows neither the invitation nor the add tile while the list is still loading', async () => {
    jest.spyOn(db, 'all').mockReturnValue(new Promise(() => undefined));
    await renderFamily();

    expect(screen.getByRole('header', { name: 'Who is not feeling well today?' })).toBeOnTheScreen();
    expect(screen.queryByText('Add your first family member')).not.toBeOnTheScreen();
    expect(screen.queryByText('Add a family member')).not.toBeOnTheScreen();
  });
});

describe('Family screen: the grid', () => {
  it('shows one tile per member with the age and first condition beneath the name', async () => {
    await saveMember(
      db,
      member({ id: 'papa', name: 'Papa', age: 62, face: 2, conditions: ['Diabetes', 'BP'] }),
    );
    await saveMember(db, member({ id: 'aarav', name: 'Aarav', age: 7, face: 0, kind: 'Child' }));
    await renderFamily();

    expect(await screen.findByRole('button', { name: 'Papa, 62 years, Diabetes' })).toBeOnTheScreen();
    expect(screen.getByText('62 · Diabetes')).toBeOnTheScreen();
    // Nothing to tag: the age alone, with its unit so a bare number is never left hanging.
    expect(screen.getByText('7 years')).toBeOnTheScreen();
  });

  it('tells how many free places are left on the add tile', async () => {
    await addMembers(4);
    await renderFamily();

    expect(await screen.findByText('Add a family member')).toBeOnTheScreen();
    expect(screen.getByText('1 of 5 free places left')).toBeOnTheScreen();
  });

  it('says there is no limit once Plus is on', async () => {
    await setSetting(db, 'plus', '1');
    await addMembers(5);
    await renderFamily();

    expect(await screen.findByText('No limit with Plus')).toBeOnTheScreen();
    expect(screen.queryByText(/free places left/)).not.toBeOnTheScreen();
  });

  it('opens that member from a tap on their tile', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62 }));
    await renderFamily();

    await fireEvent.press(await screen.findByRole('button', { name: /^Papa/ }));

    await waitFor(() => expect(screen).toHavePathname('/member/papa'));
  });

  it('opens the editor for a new member while there is a free place', async () => {
    await addMembers(4);
    await renderFamily();

    await fireEvent.press(await screen.findByRole('button', { name: /Add a family member/ }));

    await waitFor(() => expect(screen).toHavePathname('/member/edit'));
  });

  it('opens the paywall, with its Plus copy, when the sixth member is added on the free plan', async () => {
    await addMembers(5);
    await renderFamily();

    await fireEvent.press(await screen.findByRole('button', { name: /Add a family member/ }));

    await waitFor(() => expect(screen).toHavePathname('/paywall'));
    expect(screen.getByRole('button', { name: 'Try Plus (demo — no charge)' })).toBeOnTheScreen();
  });

  it('lets a Plus family add a sixth member', async () => {
    await setSetting(db, 'plus', 'true');
    await addMembers(5);
    await renderFamily();

    await fireEvent.press(await screen.findByRole('button', { name: /Add a family member/ }));

    await waitFor(() => expect(screen).toHavePathname('/member/edit'));
  });

  it('truncates long names to one line, in Latin and Devanagari', async () => {
    const long = 'Venkata Subramaniam Ramachandran Iyer Sundararajan Padmanabhan';
    const hindi = 'श्रीमती सावित्रीदेवी रामचंद्रन अय्यर सुंदरराजन पद्मनाभन';
    expect(long).toHaveLength(62);
    await saveMember(db, member({ id: 'a', name: long, conditions: ['Chronic obstructive pulmonary disease'] }));
    await saveMember(db, member({ id: 'b', name: hindi }));
    await renderFamily();

    const longName = await screen.findByText(long);
    const hindiName = screen.getByText(hindi);
    expect(longName.props.numberOfLines).toBe(1);
    expect(hindiName.props.numberOfLines).toBe(1);
    expect(screen.getByText(/Chronic obstructive/).props.numberOfLines).toBe(1);
  });
});

describe('Family screen: coming back from another screen', () => {
  it('shows a member added in the editor when the user returns', async () => {
    await addMembers(1);
    await renderFamily();
    await screen.findByText('Person 1');

    await fireEvent.press(screen.getByRole('button', { name: /Add a family member/ }));
    await waitFor(() => expect(screen).toHavePathname('/member/edit'));
    await fireEvent.press(screen.getByText('Save Dadi and go back'));

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await screen.findByRole('button', { name: /^Dadi/ })).toBeOnTheScreen();
    expect(screen.getByText('Person 1')).toBeOnTheScreen();
  });

  it('picks up Plus switched on in the paywall: the add tile stops counting places', async () => {
    await addMembers(5);
    await renderFamily();
    await fireEvent.press(await screen.findByRole('button', { name: /Add a family member/ }));
    await waitFor(() => expect(screen).toHavePathname('/paywall'));

    await fireEvent.press(screen.getByRole('button', { name: 'Try Plus (demo — no charge)' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await screen.findByText('No limit with Plus')).toBeOnTheScreen();
  });
});

describe('Family screen: edit and remove', () => {
  async function openActionsFor(name: RegExp) {
    await fireEvent(await screen.findByRole('button', { name }), 'longPress');
    return screen.findByTestId('sheet-panel');
  }

  beforeEach(async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 62 }));
    await saveMember(db, member({ id: 'mummy', name: 'Mummy', age: 58 }));
  });

  it('offers Edit and Remove on a long press', async () => {
    await renderFamily();
    const panel = await openActionsFor(/^Papa/);

    expect(within(panel).getByText('Papa')).toBeOnTheScreen();
    expect(within(panel).getByRole('button', { name: 'Edit' })).toBeOnTheScreen();
    expect(within(panel).getByRole('button', { name: 'Remove' })).toBeOnTheScreen();
  });

  it('opens the editor for that member with Edit', async () => {
    await renderFamily();
    const panel = await openActionsFor(/^Papa/);

    await fireEvent.press(within(panel).getByRole('button', { name: 'Edit' }));

    await waitFor(() => expect(screen).toHavePathname('/member/edit'));
    expect(screen).toHaveSearchParams({ id: 'papa' });
  });

  it('asks before removing, naming the person and what will be deleted', async () => {
    await renderFamily();
    const panel = await openActionsFor(/^Papa/);

    await fireEvent.press(within(panel).getByRole('button', { name: 'Remove' }));

    expect(
      await screen.findByText('Remove Papa? Their check-ins and records will be deleted.'),
    ).toBeOnTheScreen();
    // Nothing is deleted until it is confirmed.
    expect((await listMembers(db)).map((m) => m.id)).toEqual(['papa', 'mummy']);
  });

  it('keeps everyone when the user changes their mind', async () => {
    await renderFamily();
    const panel = await openActionsFor(/^Papa/);
    await fireEvent.press(within(panel).getByRole('button', { name: 'Remove' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'No, go back' }));

    expect((await listMembers(db)).map((m) => m.id)).toEqual(['papa', 'mummy']);
    expect(await screen.findByRole('button', { name: 'Remove' })).toBeOnTheScreen();
  });

  it('removes the person and their check-ins once confirmed, and tells the user', async () => {
    await startCheckin(db, 'papa', false, { newId: ids('c'), now: () => '2026-10-29T10:00:00.000Z' });
    await renderFamily();
    const panel = await openActionsFor(/^Papa/);
    await fireEvent.press(within(panel).getByRole('button', { name: 'Remove' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'Yes, remove' }));

    await waitFor(() => expect(screen.queryByRole('button', { name: /^Papa/ })).not.toBeOnTheScreen());
    expect(screen.getByRole('button', { name: /^Mummy/ })).toBeOnTheScreen();
    expect((await listMembers(db)).map((m) => m.id)).toEqual(['mummy']);
    expect(await db.all('SELECT id FROM checkins')).toEqual([]);
    expect(await screen.findByText('Papa removed')).toBeOnTheScreen();
  });

  const PAPA_PHOTO = 'file:///data/document/prescriptions/papa.jpg';
  const MUMMY_PHOTO = 'file:///data/document/prescriptions/mummy.jpg';

  async function seedPhotos() {
    resetFiles();
    files.add(PAPA_PHOTO);
    files.add(MUMMY_PHOTO);
    const d = { newId: ids('rx'), now: () => '2026-10-29T10:00:00.000Z' };
    const rx = (memberId: string, photoPath: string | null) => ({
      memberId,
      visitDate: '2026-10-12',
      doctor: '',
      medicines: [],
      notes: '',
      photoPath,
    });
    await addPrescription(db, rx('papa', PAPA_PHOTO), d);
    await addPrescription(db, rx('papa', null), d);
    await addPrescription(db, rx('mummy', MUMMY_PHOTO), d);
  }

  it('deletes the prescriptions, and their photo files, of the person removed', async () => {
    await seedPhotos();
    await renderFamily();
    const panel = await openActionsFor(/^Papa/);
    await fireEvent.press(within(panel).getByRole('button', { name: 'Remove' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'Yes, remove' }));

    expect(await screen.findByText('Papa removed')).toBeOnTheScreen();
    expect(deleted).toEqual([PAPA_PHOTO]);
    expect(files.has(PAPA_PHOTO)).toBe(false);
    expect(files.has(MUMMY_PHOTO)).toBe(true); // somebody else's photo is left alone
    expect(await db.all('SELECT member_id FROM prescriptions')).toEqual([{ member_id: 'mummy' }]);
  });

  it('keeps the photo files when the removal fails', async () => {
    await seedPhotos();
    await renderFamily();
    const panel = await openActionsFor(/^Papa/);
    await fireEvent.press(within(panel).getByRole('button', { name: 'Remove' }));
    jest.spyOn(db, 'tx').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(await screen.findByRole('button', { name: 'Yes, remove' }));

    expect(await screen.findByText('Could not remove Papa. Please try again.')).toBeOnTheScreen();
    expect(deleted).toEqual([]);
    expect(files.has(PAPA_PHOTO)).toBe(true);
  });

  it('still removes the person when a photo file will not go', async () => {
    await seedPhotos();
    stuck.add(PAPA_PHOTO);
    await renderFamily();
    const panel = await openActionsFor(/^Papa/);
    await fireEvent.press(within(panel).getByRole('button', { name: 'Remove' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'Yes, remove' }));

    expect(await screen.findByText('Papa removed')).toBeOnTheScreen();
    expect((await listMembers(db)).map((m) => m.id)).toEqual(['mummy']);
  });

  it('frees a place on the add tile after a removal', async () => {
    await renderFamily();
    expect(await screen.findByText('3 of 5 free places left')).toBeOnTheScreen();
    const panel = await openActionsFor(/^Papa/);
    await fireEvent.press(within(panel).getByRole('button', { name: 'Remove' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Yes, remove' }));

    expect(await screen.findByText('4 of 5 free places left')).toBeOnTheScreen();
  });

  it('keeps the confirmation open and says so when the removal fails', async () => {
    await renderFamily();
    const panel = await openActionsFor(/^Papa/);
    await fireEvent.press(within(panel).getByRole('button', { name: 'Remove' }));
    jest.spyOn(db, 'tx').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(await screen.findByRole('button', { name: 'Yes, remove' }));

    expect(await screen.findByText('Could not remove Papa. Please try again.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Yes, remove' })).toBeOnTheScreen();
    expect((await listMembers(db)).map((m) => m.id)).toEqual(['papa', 'mummy']);
  });
});

describe('Family screen: when the list cannot be read', () => {
  it('says so, instead of pretending nobody has been added, and recovers on Try again', async () => {
    await addMembers(1);
    const failing = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await renderFamily();

    expect(await screen.findByText('We could not open your family list.')).toBeOnTheScreen();
    expect(screen.queryByText('Add your first family member')).not.toBeOnTheScreen();

    failing.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Person 1')).toBeOnTheScreen();
    expect(screen.queryByText('We could not open your family list.')).not.toBeOnTheScreen();
  });
});

describe('Family screen: the family tree', () => {
  it('opens the family tree from a button under the faces', async () => {
    await addMembers(2);
    await renderFamily();

    await fireEvent.press(await screen.findByRole('button', { name: 'See the family tree' }));
    expect(await screen.findByText('Tree stand-in')).toBeOnTheScreen();
  });

  it('has no family tree button before anyone is added', async () => {
    await renderFamily();
    await screen.findByRole('button', { name: 'Add your first family member' });
    expect(screen.queryByRole('button', { name: 'See the family tree' })).toBeNull();
  });
});
