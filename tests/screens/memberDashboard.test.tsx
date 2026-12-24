// The member dashboard: where a tap on a face on the Family screen lands. Runs the real screen
// under real expo-router navigation with a real in-memory database. The chat, result and editor
// belong to later steps (and Task 7's editor is stood in for), so those routes are simple
// stand-ins and the tests check where the dashboard sent the user.

import { StyleSheet, Text as NativeText } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import Family from '../../app/(tabs)/family';
import MemberDashboard from '../../app/member/[id]';
import { addMessage, finishCheckin, setComplaint, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { addPrescription } from '../../src/db/prescriptions';
import type { Light } from '../../src/domain/types';
import { CLOSE_PHOTO, PRESCRIPTIONS, openPhotoLabel } from '../../src/prescriptions/prescriptionCopy';
import { tokens } from '../../src/theme/tokens';
import { ids, member, suggestion } from '../db/fixtures';
import { closeDb, freshDb } from './currentDb';
import { renderScreens } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);

let db: OpenDb;

const dark = tokens.color.dark;

const dadi = member({
  id: 'dadi',
  name: 'Dadi',
  age: 84,
  face: 7,
  relation: 'Grandmother',
  gender: 'Female',
  familyFlags: ['diabetes'],
});

const papa = member({
  id: 'papa',
  name: 'Papa',
  age: 62,
  face: 2,
  relation: 'Father',
  gender: 'Male',
  heightCm: 172,
  weightKg: 70,
  bloodGroup: 'O+',
  conditions: ['Diabetes', 'BP'],
  allergies: ['Penicillin'],
  medicines: ['Metformin', 'Amlodipine'],
  parentIds: ['dadi'],
});

// A person with nothing filled in beyond the basics, and nobody above them.
const plain = member({ id: 'plain', name: 'Meera', age: 35, face: 5, relation: 'Wife' });

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY).toISOString();

/**
 * A check-in that began `days` ago. With a light it is finished, a day after it began (so a row
 * that counted from the wrong end would show); without one it is left open.
 */
async function checkin(
  memberId: string,
  days: number,
  complaint: string,
  light: Light | null,
  practice = false,
): Promise<string> {
  const id = `c-${memberId}-${days}`;
  await startCheckin(db, memberId, practice, { newId: () => id, now: () => daysAgo(days) });
  if (complaint !== '') {
    await addMessage(db, id, { role: 'user', text: complaint }, { newId: () => `m-${id}`, now: () => daysAgo(days) });
    await setComplaint(db, id, complaint);
  }
  if (light !== null) {
    const ended = { newId: () => id, now: () => daysAgo(Math.max(days - 1, 0)) };
    await finishCheckin(db, id, suggestion(light, { practice }), ended);
  }
  return id;
}

function EditorStandIn() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <>
      <NativeText>{`Editor stand-in for ${id}`}</NativeText>
      <NativeText
        onPress={async () => {
          await saveMember(db, { ...papa, name: 'Papa Ji', weightKg: 68 });
          router.back();
        }}
      >
        Save changes and go back
      </NativeText>
      <NativeText onPress={() => router.back()}>Go back without saving</NativeText>
    </>
  );
}

function ChatStandIn() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <NativeText>{`Chat stand-in for ${id}`}</NativeText>;
}

function ResultStandIn() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <NativeText>{`Result stand-in for ${id}`}</NativeText>;
}

const routes = {
  '(tabs)/family': Family,
  'member/[id]': MemberDashboard,
  'member/edit': EditorStandIn,
  'chat/[id]': ChatStandIn,
  'result/[id]': ResultStandIn,
};

async function openDashboard(id = 'papa') {
  await renderScreens(routes, `/member/${id}`);
  await screen.findByRole('header', { name: 'Health at a glance' });
}

beforeEach(async () => {
  db = await freshDb();
  await saveMember(db, dadi);
  await saveMember(db, papa);
  await saveMember(db, plain);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Opening a dashboard', () => {
  it('opens from a tap on that face on the Family screen', async () => {
    await renderScreens(routes, '/family');

    await fireEvent.press(await screen.findByRole('button', { name: /^Papa/ }));

    expect(await screen.findByRole('header', { name: 'Health at a glance' })).toBeOnTheScreen();
    expect(screen).toHavePathname('/member/papa');
    expect(screen.getByRole('header', { name: 'Papa' })).toBeOnTheScreen();
  });

  it('shows nothing of the page while the person is still being read', async () => {
    jest.spyOn(db, 'first').mockReturnValue(new Promise(() => undefined));
    await renderScreens(routes, '/member/papa');

    expect(screen.queryByText('Health at a glance')).not.toBeOnTheScreen();
    expect(screen.queryByText("We couldn't find this person.")).not.toBeOnTheScreen();
    expect(screen.queryByText('We could not open this page.')).not.toBeOnTheScreen();
  });
});

describe('The header', () => {
  it('shows a large face, the name, and the age and relation', async () => {
    await openDashboard();

    const face = screen.getByTestId('face-avatar', { includeHiddenElements: true });
    // Silent for a screen reader: the name is written beside it.
    expect(within(face).queryByRole('image')).toBeNull();
    expect(StyleSheet.flatten(face.props.style).width).toBeGreaterThanOrEqual(tokens.touch * 2);
    expect(screen.getByRole('header', { name: 'Papa' })).toBeOnTheScreen();
    expect(screen.getByText('62 years · Father')).toBeOnTheScreen();
  });

  it('keeps a long name to one line', async () => {
    const long = 'N'.repeat(70);
    await saveMember(db, member({ id: 'long', name: long, age: 40 }));
    await openDashboard('long');

    expect(screen.getByText(long).props.numberOfLines).toBe(1);
  });

  it('says "1 year" for a one-year-old, not "1 years"', async () => {
    await saveMember(db, member({ id: 'baby', name: 'Munni', age: 1, kind: 'Child', relation: 'Daughter' }));
    await openDashboard('baby');

    expect(screen.getAllByText('1 year').length).toBeGreaterThan(0);
    expect(screen.queryByText(/1 years/)).not.toBeOnTheScreen();
  });

  it('opens the editor for this person from the Edit button', async () => {
    await openDashboard();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));

    expect(await screen.findByText('Editor stand-in for papa')).toBeOnTheScreen();
    expect(screen).toHavePathname('/member/edit');
    expect(screen).toHaveSearchParams({ id: 'papa' });
  });

  it('shows what was changed in the editor when the person comes back', async () => {
    await openDashboard();
    expect(screen.getByText('70 kg')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    await fireEvent.press(await screen.findByText('Save changes and go back'));

    expect(await screen.findByRole('header', { name: 'Papa Ji' })).toBeOnTheScreen();
    expect(screen.getByText('68 kg')).toBeOnTheScreen();
    expect(screen.queryByText('70 kg')).not.toBeOnTheScreen();
  });
});

describe('The care chat hero', () => {
  it('invites a care chat, with the person named for someone other than "Self"', async () => {
    await openDashboard();

    expect(screen.getByRole('header', { name: 'Not feeling quite like yourself?' })).toBeOnTheScreen();
    expect(screen.getByText("Let's understand what Papa is feeling.")).toBeOnTheScreen();
  });

  it('does not talk about the person in the third person on their own page', async () => {
    await saveMember(db, member({ id: 'me', name: 'Surya', age: 33, relation: 'Self' }));
    await openDashboard('me');

    expect(screen.getByRole('header', { name: 'Not feeling quite like yourself?' })).toBeOnTheScreen();
    expect(screen.queryByText(/Let's understand what/)).not.toBeOnTheScreen();
    expect(screen.getByText('Sukoon will ask a few simple questions.')).toBeOnTheScreen();
  });

  it('starts a care chat for this person', async () => {
    await openDashboard();

    await fireEvent.press(screen.getByRole('button', { name: 'Start a care chat' }));

    expect(await screen.findByText('Chat stand-in for papa')).toBeOnTheScreen();
    expect(screen).toHavePathname('/chat/papa');
  });

  it('is a hero card, with its button made for the hero panel', async () => {
    await openDashboard();

    const button = screen.getByRole('button', { name: 'Start a care chat' });
    expect(button).toHaveStyle({ backgroundColor: dark.onHero, borderColor: dark.onHero });
    expect(screen.getByRole('header', { name: 'Not feeling quite like yourself?' })).toHaveStyle({
      color: dark.onHero,
    });
  });
});

describe('Health at a glance', () => {
  it('shows age, weight, height and blood group', async () => {
    await openDashboard();

    expect(screen.getByLabelText('Age: 62 years')).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight: 70 kg')).toBeOnTheScreen();
    expect(screen.getByLabelText('Height: 172 cm')).toBeOnTheScreen();
    expect(screen.getByLabelText('Blood group: O+')).toBeOnTheScreen();
    expect(screen.getByText('70 kg')).toBeOnTheScreen();
    expect(screen.getByText('172 cm')).toBeOnTheScreen();
    expect(screen.getByText('O+')).toBeOnTheScreen();
  });

  it('shows a dash for anything missing, which a screen reader hears as "not recorded"', async () => {
    await openDashboard('plain');

    expect(screen.getByText('35 years')).toBeOnTheScreen();
    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(screen.getByLabelText('Weight: not recorded')).toBeOnTheScreen();
    expect(screen.getByLabelText('Height: not recorded')).toBeOnTheScreen();
    expect(screen.getByLabelText('Blood group: not recorded')).toBeOnTheScreen();
  });

  it('shows conditions and allergies as chips that are labels, not buttons', async () => {
    await openDashboard();

    for (const label of ['Diabetes', 'BP', 'Penicillin']) {
      expect(screen.getByText(label)).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: label })).not.toBeOnTheScreen();
    }
  });

  it('lists medicines one to a line', async () => {
    await openDashboard();

    expect(screen.getByText('Metformin')).toBeOnTheScreen();
    expect(screen.getByText('Amlodipine')).toBeOnTheScreen();
  });

  it('says plainly when there is nothing to list', async () => {
    await openDashboard('plain');

    expect(screen.getByText('No conditions recorded')).toBeOnTheScreen();
    expect(screen.getByText('No allergies recorded')).toBeOnTheScreen();
    expect(screen.getByText('No medicines recorded')).toBeOnTheScreen();
  });

  it('does not say "none recorded" for a list that has something in it', async () => {
    await openDashboard();

    expect(screen.queryByText('No conditions recorded')).not.toBeOnTheScreen();
    expect(screen.queryByText('No allergies recorded')).not.toBeOnTheScreen();
    expect(screen.queryByText('No medicines recorded')).not.toBeOnTheScreen();
  });
});

describe('Family history', () => {
  it('warns when a parent has a condition that runs in the family', async () => {
    await openDashboard();

    expect(
      screen.getByText('Family history: watch for early signs of diabetes (Dadi)'),
    ).toBeOnTheScreen();
  });

  it('follows the line back through the grandparents', async () => {
    await saveMember(db, member({ id: 'nani', name: 'Nani', age: 90, familyFlags: ['diabetes', 'thyroid'] }));
    await saveMember(db, member({ ...papa, parentIds: ['dadi', 'nani'] }));
    await openDashboard();

    expect(
      screen.getByText('Family history: watch for early signs of diabetes (Dadi, Nani)'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Family history: watch for early signs of thyroid (Nani)')).toBeOnTheScreen();
  });

  it('shows no banner when nobody above has a flag', async () => {
    await openDashboard('plain');

    expect(screen.queryByText(/Family history/)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('family-history-banner')).not.toBeOnTheScreen();
  });

  it('does not count the person\'s own flags as family history', async () => {
    await saveMember(db, member({ id: 'solo', name: 'Solo', age: 50, familyFlags: ['cancer'] }));
    await openDashboard('solo');

    expect(screen.queryByText(/Family history/)).not.toBeOnTheScreen();
  });
});

describe('Records', () => {
  it('holds a place for documents, which arrive in the next update', async () => {
    await openDashboard();

    expect(screen.getByRole('header', { name: 'Medical records' })).toBeOnTheScreen();
    expect(screen.getByText('Scanned reports and documents arrive in the next update.')).toBeOnTheScreen();
  });
});

describe('Recent check-ins', () => {
  it('says so when there are none yet', async () => {
    await openDashboard();

    expect(screen.getByRole('header', { name: 'Recent check-ins' })).toBeOnTheScreen();
    expect(screen.getByText('No check-ins yet.')).toBeOnTheScreen();
    expect(screen.queryByTestId('checkin-row')).not.toBeOnTheScreen();
  });

  it('shows the last five, newest first, and no others', async () => {
    for (let days = 1; days <= 7; days++) await checkin('papa', days, `Complaint ${days}`, 'green');
    await openDashboard();

    const rows = screen.getAllByTestId('checkin-row');
    expect(rows).toHaveLength(5);
    rows.forEach((row, i) => expect(within(row).getByText(`Complaint ${i + 1}`)).toBeOnTheScreen());
    expect(screen.queryByText('Complaint 6')).not.toBeOnTheScreen();
    expect(screen.queryByText('Complaint 7')).not.toBeOnTheScreen();
  });

  it("shows only this person's check-ins", async () => {
    await checkin('papa', 2, 'Papa headache', 'green');
    await checkin('plain', 1, 'Meera cough', 'red');
    await openDashboard();

    expect(screen.getByText('Papa headache')).toBeOnTheScreen();
    expect(screen.queryByText('Meera cough')).not.toBeOnTheScreen();
  });

  it('gives each light a coloured dot and its word, so colour is never alone', async () => {
    await checkin('papa', 1, 'Green one', 'green');
    await checkin('papa', 2, 'Yellow one', 'yellow');
    await checkin('papa', 3, 'Red one', 'red');
    await checkin('papa', 4, 'Open one', null);
    await openDashboard();

    const [green, yellow, red, open] = screen.getAllByTestId('checkin-row');
    expect(within(green).getByText('Care at home')).toBeOnTheScreen();
    expect(within(green).getByTestId('checkin-dot')).toHaveStyle({ backgroundColor: dark.green });
    expect(within(yellow).getByText('Watch closely')).toBeOnTheScreen();
    expect(within(yellow).getByTestId('checkin-dot')).toHaveStyle({ backgroundColor: dark.yellow });
    expect(within(red).getByText('Urgent')).toBeOnTheScreen();
    expect(within(red).getByTestId('checkin-dot')).toHaveStyle({ backgroundColor: dark.red });
    expect(within(open).getByText('Not finished')).toBeOnTheScreen();
  });

  it('draws an unfinished check-in as an empty ring, not a lamp colour', async () => {
    await checkin('papa', 1, 'Open one', null);
    await openDashboard();

    const dot = within(screen.getByTestId('checkin-row')).getByTestId('checkin-dot');
    expect(dot).toHaveStyle({ backgroundColor: 'transparent', borderColor: dark.textMuted });
  });

  it('shows how long ago each began', async () => {
    await checkin('papa', 0, 'Today one', 'green');
    await checkin('papa', 1, 'Yesterday one', 'green');
    await checkin('papa', 20, 'Old one', 'green');
    await openDashboard();

    const [today, yesterday, old] = screen.getAllByTestId('checkin-row');
    expect(within(today).getByText('today · AI')).toBeOnTheScreen();
    expect(within(yesterday).getByText('yesterday · AI')).toBeOnTheScreen();
    expect(within(old).getByText('20 days ago · AI')).toBeOnTheScreen();
  });

  it('shows the first line of what was wrong, and only that line', async () => {
    await checkin('papa', 2, 'Fever since morning\nAlso a dry cough at night', 'yellow');
    await openDashboard();

    const row = screen.getByTestId('checkin-row');
    const complaint = within(row).getByText('Fever since morning');
    expect(complaint.props.numberOfLines).toBe(1);
    expect(within(row).queryByText(/dry cough/)).not.toBeOnTheScreen();
  });

  it('shows no complaint line when none was given', async () => {
    await checkin('papa', 2, '', 'green');
    await openDashboard();

    const row = screen.getByTestId('checkin-row');
    expect(within(row).getByText('Care at home')).toBeOnTheScreen();
    expect(within(row).getByText('2 days ago · AI')).toBeOnTheScreen();
    expect(within(row).queryByTestId('checkin-complaint')).not.toBeOnTheScreen();
  });

  it('marks a practice check-in as practice', async () => {
    await checkin('papa', 3, 'Practice run', 'green', true);
    await openDashboard();

    expect(within(screen.getByTestId('checkin-row')).getByText('3 days ago · Practice')).toBeOnTheScreen();
  });

  it('marks a smart (AI) check-in with an AI tag, in words too', async () => {
    await checkin('papa', 3, 'Fever since morning', 'green', false);
    await openDashboard();

    const row = screen.getByTestId('checkin-row');
    expect(within(row).getByText('3 days ago · AI')).toBeOnTheScreen();
    expect(row.props.accessibilityLabel).toMatch(/AI check-in/);
    expect(within(row).queryByText(/Practice/)).not.toBeOnTheScreen();
  });

  it('opens the result of a finished check-in', async () => {
    const id = await checkin('papa', 3, 'Headache', 'green');
    await openDashboard();

    await fireEvent.press(screen.getByRole('button', { name: /Care at home.*Headache/ }));

    expect(await screen.findByText(`Result stand-in for ${id}`)).toBeOnTheScreen();
    expect(screen).toHavePathname(`/result/${id}`);
  });

  it('names a finished row in words for a screen reader, with a hint', async () => {
    await checkin('papa', 3, 'Headache', 'red');
    await openDashboard();

    const row = screen.getByRole('button', { name: 'Urgent, 3 days ago, AI check-in, Headache' });
    expect(row.props.accessibilityHint).toMatch(/result/i);
  });

  it('does not open anything for a check-in that was never finished', async () => {
    await checkin('papa', 3, 'Headache', null);
    await openDashboard();

    expect(screen.getByText('Not finished')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Not finished/ })).not.toBeOnTheScreen();
  });

  it('shows a check-in made elsewhere when the page comes back into view', async () => {
    await openDashboard();
    expect(screen.getByText('No check-ins yet.')).toBeOnTheScreen();

    await checkin('papa', 0, 'Fresh complaint', 'yellow');
    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    await fireEvent.press(await screen.findByText('Go back without saving'));

    expect(await screen.findByText('Fresh complaint')).toBeOnTheScreen();
    expect(screen.queryByText('No check-ins yet.')).not.toBeOnTheScreen();
  });
});

describe('When the person cannot be found', () => {
  it('says so, with a Back button that goes to the Family screen when nothing is behind it', async () => {
    await renderScreens(routes, '/member/ghost');

    expect(await screen.findByRole('header', { name: "We couldn't find this person." })).toBeOnTheScreen();
    expect(screen.queryByText('Health at a glance')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });

  it('goes back to where the person came from when there is somewhere to go back to', async () => {
    await renderScreens(routes, '/family');
    await screen.findByRole('button', { name: /^Papa/ });
    // Papa vanishes between the grid being drawn and the tap.
    await db.run('DELETE FROM members WHERE id = ?', ['papa']);
    await fireEvent.press(screen.getByRole('button', { name: /^Papa/ }));
    await screen.findByText("We couldn't find this person.");

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await screen.findByRole('header', { name: 'Who is not feeling well today?' })).toBeOnTheScreen();
  });
});

describe('When the page cannot be read', () => {
  it('says so, rather than showing a blank page, and tries again on request', async () => {
    const failing = jest.spyOn(db, 'first').mockRejectedValue(new Error('locked'));
    await renderScreens(routes, '/member/papa');

    expect(await screen.findByText('We could not open this page.')).toBeOnTheScreen();
    expect(screen.queryByText('Health at a glance')).not.toBeOnTheScreen();

    failing.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('header', { name: 'Health at a glance' })).toBeOnTheScreen();
    expect(screen.queryByText('We could not open this page.')).not.toBeOnTheScreen();
  });

  it('shows Try again as busy while it reads again, so a second tap is not needed', async () => {
    const failing = jest.spyOn(db, 'first').mockRejectedValue(new Error('locked'));
    await renderScreens(routes, '/member/papa');
    await screen.findByText('We could not open this page.');
    failing.mockReturnValue(new Promise(() => undefined));

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('button', { name: 'Try again' })).toBeBusy();
    expect(screen.getByText('We could not open this page.')).toBeOnTheScreen();
  });

  it('offers Back as well', async () => {
    jest.spyOn(db, 'first').mockRejectedValue(new Error('locked'));
    await renderScreens(routes, '/member/papa');
    await screen.findByText('We could not open this page.');

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });

  it('keeps showing the last good page, and says it could not refresh, when a later read fails', async () => {
    await openDashboard();
    const failing = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));

    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    await fireEvent.press(await screen.findByText('Go back without saving'));

    expect(await screen.findByText("We couldn't refresh this page.")).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Health at a glance' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Papa' })).toBeOnTheScreen();

    failing.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(screen.queryByText("We couldn't refresh this page.")).not.toBeOnTheScreen());
  });

  it('shows Try again on that notice as busy while it reads again', async () => {
    await openDashboard();
    const failing = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    await fireEvent.press(await screen.findByText('Go back without saving'));
    await screen.findByText("We couldn't refresh this page.");
    failing.mockReturnValue(new Promise(() => undefined));

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('button', { name: 'Try again' })).toBeBusy();
    // Still the last good page underneath while it tries.
    expect(screen.getByRole('header', { name: 'Papa' })).toBeOnTheScreen();
  });

  it('does not show that notice when every read has worked', async () => {
    await openDashboard();

    expect(screen.queryByText("We couldn't refresh this page.")).not.toBeOnTheScreen();
  });
});

describe('Health at a glance: gender', () => {
  it('shows the chosen gender', async () => {
    await openDashboard();
    expect(screen.getByLabelText('Gender: Male')).toBeOnTheScreen();
  });

  it('shows a dash when no gender was chosen, heard as "not recorded"', async () => {
    await saveMember(db, member({ id: 'nogender', name: 'Papa', age: 54, gender: 'Unspecified' }));
    await openDashboard('nogender');

    expect(screen.getByLabelText('Gender: not recorded')).toBeOnTheScreen();
    expect(screen.queryByText('Unspecified')).not.toBeOnTheScreen();
  });
});

// Final review M4: this pushed page has no tab bar, and older people on gesture navigation could not
// find the way out. A plain "Back" now sits at the very top.
describe('Back', () => {
  it('is a visible "Back" button at the top of the page, at least 48 dp tall', async () => {
    await openDashboard();

    const back = screen.getByRole('button', { name: 'Back' });
    expect(within(back).getByText('Back')).toBeOnTheScreen();
    expect(StyleSheet.flatten(back.props.style).minHeight).toBeGreaterThanOrEqual(tokens.touch);
    const tree = JSON.stringify(screen.toJSON());
    expect(tree.indexOf('"testID":"dashboard-back"')).toBeGreaterThan(-1);
    expect(tree.indexOf('"testID":"dashboard-back"')).toBeLessThan(tree.indexOf('"testID":"section-header"'));
  });

  it('goes back to the Family screen', async () => {
    await renderScreens(routes, '/family');
    await fireEvent.press(await screen.findByRole('button', { name: /^Papa/ }));
    await screen.findByRole('header', { name: 'Health at a glance' });

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });

  it('goes to the Family screen when the page was opened with nothing underneath', async () => {
    await openDashboard();

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });
});

describe('Prescriptions', () => {
  const newId = ids('rx');
  const add = (p: Parameters<typeof addPrescription>[1]) =>
    addPrescription(db, p, { newId, now: () => '2026-10-30T09:00:00.000Z' });
  const rx = (memberId: string, visitDate: string, rest: object = {}) => ({
    memberId,
    visitDate,
    doctor: '',
    medicines: [],
    notes: '',
    photoPath: null,
    ...rest,
  });

  it('lists prescriptions with date, doctor and medicines', async () => {
    await add(rx('papa', '2026-08-01', { doctor: 'Dr Rao', medicines: ['Atorvastatin'] }));
    await add(rx('papa', '2026-10-12', { doctor: 'Dr Sharma', medicines: ['Paracetamol', 'Cetirizine'] }));
    await openDashboard();

    expect(screen.getByRole('header', { name: PRESCRIPTIONS })).toBeOnTheScreen();
    expect(screen.getByText('12 Oct 2026')).toBeOnTheScreen();
    expect(screen.getByText('Dr Sharma')).toBeOnTheScreen();
    expect(screen.getByText('Paracetamol, Cetirizine')).toBeOnTheScreen();
    expect(screen.getByText('1 Aug 2026')).toBeOnTheScreen();
    expect(screen.getByText('Dr Rao')).toBeOnTheScreen();
    expect(screen.getByText('Atorvastatin')).toBeOnTheScreen();
    // Newest visit first.
    const tree = JSON.stringify(screen.toJSON());
    expect(tree.indexOf('12 Oct 2026')).toBeLessThan(tree.indexOf('1 Aug 2026'));
  });

  it("shows only this person's prescriptions", async () => {
    await add(rx('dadi', '2026-10-12', { doctor: 'Dr Not Papa' }));
    await add(rx('papa', '2026-10-11', { doctor: 'Dr Papa' }));
    await openDashboard();

    expect(screen.getByText('Dr Papa')).toBeOnTheScreen();
    expect(screen.queryByText('Dr Not Papa')).not.toBeOnTheScreen();
  });

  it('still shows a prescription that has no doctor and no medicines', async () => {
    await add(rx('papa', '2026-10-12'));
    await openDashboard();

    expect(screen.getByText('12 Oct 2026')).toBeOnTheScreen();
  });

  it('shows no photo button for a prescription without a photo', async () => {
    await add(rx('papa', '2026-10-12', { doctor: 'Dr Sharma' }));
    await openDashboard();

    expect(screen.queryByRole('button', { name: /Open the photo/ })).not.toBeOnTheScreen();
  });

  it('tapping a photo thumbnail opens it full size, with a Close button', async () => {
    const photo = 'file:///docs/prescriptions/a.jpg';
    await add(rx('papa', '2026-10-12', { doctor: 'Dr Sharma', photoPath: photo }));
    await openDashboard();
    expect(screen.queryByRole('button', { name: CLOSE_PHOTO })).not.toBeOnTheScreen();

    const thumbnail = screen.getByRole('button', { name: 'Open the photo of the prescription from 12 Oct 2026' });
    expect(StyleSheet.flatten(thumbnail.props.style).minHeight).toBeGreaterThanOrEqual(tokens.touch);
    expect(StyleSheet.flatten(thumbnail.props.style).minWidth).toBeGreaterThanOrEqual(tokens.touch);
    await fireEvent.press(thumbnail);

    expect(screen.getByTestId('photo-viewer-image').props.source).toEqual({ uri: photo });
    const close = screen.getByRole('button', { name: CLOSE_PHOTO });
    expect(StyleSheet.flatten(close.props.style).minHeight).toBeGreaterThanOrEqual(tokens.touch);

    await fireEvent.press(close);

    expect(screen.queryByTestId('photo-viewer-image')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: CLOSE_PHOTO })).not.toBeOnTheScreen();
  });

  it('names each thumbnail by the visit it belongs to, so a screen reader can tell them apart', async () => {
    await add(rx('papa', '2026-08-01', { doctor: 'Dr Rao', photoPath: 'file:///docs/prescriptions/a.jpg' }));
    await add(rx('papa', '2026-10-12', { doctor: 'Dr Sharma', photoPath: 'file:///docs/prescriptions/b.jpg' }));
    await openDashboard();

    expect(screen.getAllByTestId('prescription-thumbnail').map((t) => t.props.accessibilityLabel)).toEqual([
      'Open the photo of the prescription from 12 Oct 2026',
      'Open the photo of the prescription from 1 Aug 2026',
    ]);
    expect(openPhotoLabel('1 Aug 2026')).toBe('Open the photo of the prescription from 1 Aug 2026');
  });

  it('shows nothing about prescriptions when there are none', async () => {
    await openDashboard();

    expect(screen.queryByText(PRESCRIPTIONS)).not.toBeOnTheScreen();
    expect(screen.queryByText(/prescription/i)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('section-prescriptions')).not.toBeOnTheScreen();
  });
});
