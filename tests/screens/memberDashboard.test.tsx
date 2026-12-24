// One person's page. Runs the real screen under real expo-router navigation with a real in-memory
// database. The screens it leads to are stand-ins, and the tests check where it sent the person.

import { Dimensions, StyleSheet, Text as NativeText } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import MemberDashboard from '../../app/member/[id]';
import { addMessage, finishCheckin, setComplaint, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { addPrescription } from '../../src/db/prescriptions';
import type { Light } from '../../src/domain/types';
import { personCopy } from '../../src/member/dashboard/personCopy';
import { prescriptionCopy } from '../../src/prescriptions/prescriptionCopy';
import { tokens } from '../../src/theme/tokens';
import { member, suggestion } from '../db/fixtures';
import { closeDb, freshDb } from './currentDb';
import { layoutIn, renderScreens } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
const mockExport = jest.fn();
jest.mock('../../src/export/exportMemberReport', () => ({
  ...jest.requireActual('../../src/export/exportMemberReport'),
  exportMemberReport: (...args: unknown[]) => mockExport(...args),
}));

const words = personCopy('English');
const rxWords = prescriptionCopy('English');
const TITLE = words.doctorTitle;

let db: OpenDb;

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

const FamilyStandIn = () => <NativeText>Family stand-in</NativeText>;
const Other = () => <NativeText>Another screen</NativeText>;

const routes = {
  '(tabs)/family': FamilyStandIn,
  '(tabs)/history': Other,
  'family-tree': Other,
  'prescription/new': Other,
  'prescription/[id]': Other,
  'member/[id]': MemberDashboard,
  'member/edit': EditorStandIn,
  'chat/[id]': ChatStandIn,
  'result/[id]': ResultStandIn,
};

async function openDashboard(id = 'papa') {
  await renderScreens(routes, `/member/${id}`);
  await screen.findByTestId('person-name');
}
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(async () => {
  mockExport.mockReset().mockResolvedValue(true);
  db = await freshDb();
  await saveMember(db, dadi);
  await saveMember(db, papa);
  await saveMember(db, plain);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Who the page is about', () => {
  it('has the way back, and nothing that might turn out wrong, while it is being read', async () => {
    jest.spyOn(db, 'all').mockReturnValue(new Promise(() => undefined));
    await renderScreens(routes, '/member/papa');

    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
    expect(screen.queryByText(TITLE)).not.toBeOnTheScreen();
    expect(screen.queryByText(words.missing)).not.toBeOnTheScreen();
    expect(screen.queryByText(words.failed)).not.toBeOnTheScreen();
  });

  it('shows their leaf, name, relation, age and nearest links', async () => {
    await openDashboard();

    expect(within(screen.getByTestId('section-header')).getByTestId('leaf-avatar', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Papa' })).toBeOnTheScreen();
    expect(screen.getByText('Father, 62 years')).toBeOnTheScreen();
    expect(screen.getByText('Child of Dadi')).toBeOnTheScreen();
  });

  it('never cuts a long name', async () => {
    const long = 'Venkatanarasimharajuvaripeta Lakshminarayana';
    await saveMember(db, member({ id: 'long', name: long, age: 40 }));
    await openDashboard('long');

    const name = screen.getByRole('header', { name: long });
    expect(name.props.numberOfLines).toBeUndefined();
    // A step smaller than a short name, so that no word of it is broken in two.
    expect(name).toHaveStyle(StyleSheet.flatten(screen.getByRole('header', { name: TITLE }).props.style));
  });

  it('counts a baby in months', async () => {
    await saveMember(db, member({ id: 'baby', name: 'Munni', age: 0, ageMonths: 5, kind: 'Child', relation: 'Daughter' }));
    await openDashboard('baby');

    expect(screen.getByText('Daughter, 5 months')).toBeOnTheScreen();
  });

  it('opens the form for this person, and shows what was changed on return', async () => {
    await openDashboard();
    expect(screen.getByText('70 kg')).toBeOnTheScreen();

    await press('Edit');
    expect(await screen.findByText('Editor stand-in for papa')).toBeOnTheScreen();
    expect(screen).toHaveSearchParams({ id: 'papa' });
    await fireEvent.press(screen.getByText('Save changes and go back'));

    expect(await screen.findByRole('header', { name: 'Papa Ji' })).toBeOnTheScreen();
    expect(screen.getByText('68 kg')).toBeOnTheScreen();
    expect(screen.queryByText('70 kg')).not.toBeOnTheScreen();
  });
});

describe('Starting a care chat', () => {
  it('opens this person’s chat', async () => {
    await openDashboard();
    const button = screen.getByRole('button', { name: 'Start a care chat' });
    expect(button.props.accessibilityHint).toMatch(/Papa/);
    await fireEvent.press(button);

    expect(await screen.findByText('Chat stand-in for papa')).toBeOnTheScreen();
  });

  it('does not talk about the person in the third person on their own page', async () => {
    await saveMember(db, member({ id: 'me', name: 'Asha', age: 33, relation: 'Self' }));
    await openDashboard('me');

    expect(screen.getByRole('button', { name: 'Start a care chat' }).props.accessibilityHint).not.toMatch(/Asha/);
  });
});

describe('Someone who has died', () => {
  it('is in our memory: no chat, no new prescription and nothing for a doctor’s visit, but their health stays', async () => {
    await saveMember(db, member({ id: 'dada', name: 'Mohan', age: 81, relation: 'Dada', passedAway: true, conditions: ['Diabetes'] }));
    await openDashboard('dada');

    expect(screen.getByText('Dada, In our memory')).toBeOnTheScreen();
    expect(screen.getByText('Lived to 81 years')).toBeOnTheScreen();
    expect(screen.getByLabelText('Health conditions: Diabetes')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: words.memoryTitle })).toBeOnTheScreen();
    for (const name of ['Start a care chat', rxWords.add, /doctor/i]) expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.queryByText(words.checkins)).toBeNull();
  });

  it('says no age when nobody knows it', async () => {
    await saveMember(db, member({ id: 'dada', name: 'Mohan', age: 75, passedAway: true, ageNotedOn: null }));
    await openDashboard('dada');
    expect(screen.queryByText(/75/)).toBeNull();
  });
});

describe('If a doctor asks', () => {
  it('puts blood group, allergies, conditions and medicines together, each heard as one sentence', async () => {
    await openDashboard();

    expect(screen.getByRole('header', { name: TITLE })).toBeOnTheScreen();
    for (const label of ['Blood group: O+', 'Allergies: Penicillin', 'Health conditions: Diabetes, BP', 'Medicines, as noted: Metformin, Amlodipine']) {
      expect(screen.getByLabelText(label)).toBeOnTheScreen();
    }
    expect(screen.queryByText(words.addRest)).toBeNull();
  });

  it('says what is not written down is not written down, never "none", and offers to add it', async () => {
    await saveMember(db, { ...papa, bloodGroup: undefined, allergies: [] });
    await openDashboard();

    expect(screen.getByLabelText('Blood group: Not noted yet')).toBeOnTheScreen();
    expect(screen.getByLabelText('Allergies: Not noted yet')).toBeOnTheScreen();
    await press(words.addRest);
    expect(await screen.findByText('Editor stand-in for papa')).toBeOnTheScreen();
    expect(screen).toHaveSearchParams({ id: 'papa', step: 'health' });
  });

  it('is one short invitation when nothing is noted at all', async () => {
    await openDashboard('plain');

    expect(screen.getByText(words.nothingNoted)).toBeOnTheScreen();
    expect(screen.queryByText(words.notNoted)).toBeNull();
    expect(screen.getByRole('button', { name: words.addHealth })).toBeOnTheScreen();
  });

  it('makes the page for the doctor, and says so when it cannot', async () => {
    mockExport.mockResolvedValue(false);
    await openDashboard();
    await press(/doctor/i);

    expect(mockExport).toHaveBeenCalledWith(db, 'papa', expect.any(Date), 'English');
    expect(await screen.findByText(/could not|couldn/i)).toBeOnTheScreen();
  });

  it('shows weight, height, gender and vaccination notes further down, and only what there is', async () => {
    await saveMember(db, { ...papa, vaccines: 'Flu, October 2025' });
    await openDashboard();
    for (const label of ['Weight: 70 kg', 'Height: 172 cm', 'Vaccination notes: Flu, October 2025']) {
      expect(screen.getByLabelText(label)).toBeOnTheScreen();
    }
    expect(screen.getByText('Gender: Male')).toBeOnTheScreen();
  });

  it('has no list of other details for a person with none', async () => {
    await saveMember(db, { ...plain, gender: 'Unspecified' });
    await openDashboard('plain');
    expect(screen.queryByText(words.more)).toBeNull();
    expect(screen.queryByText('Unspecified')).toBeNull();
  });
});

describe('Family history', () => {
  const band = () => screen.getByTestId('family-history-banner');

  it('says who it is noted for, as a fact, and never what may happen', async () => {
    await saveMember(db, { ...dadi, conditions: ['Diabetes'], familyFlags: ['thyroid'] });
    await openDashboard();

    expect(within(band()).getByLabelText('Diabetes is noted for Dadi.')).toBeOnTheScreen();
    expect(within(band()).getByText('Tell your doctor about family history.')).toBeOnTheScreen();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/risk|chance|watch for|early signs|likely/i);
  });

  it('shows the faces it came down through, for the eye only, and leads to the tree', async () => {
    await openDashboard();

    expect(screen.queryByTestId('family-history-faces')).toBeNull(); // hidden from a screen reader
    expect(screen.getByTestId('family-history-faces', { includeHiddenElements: true })).toBeOnTheScreen();
    await press(words.seeInTree);
    expect(await screen.findByText('Another screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/family-tree');
    expect(screen).toHaveSearchParams({ focus: 'papa', trace: 'diabetes' });
  });

  it('is not there when nothing is noted for anybody above', async () => {
    await openDashboard('plain');
    expect(screen.queryByTestId('family-history-banner')).toBeNull();
  });

  it('says what was noted on the person’s own form', async () => {
    await saveMember(db, member({ id: 'solo', name: 'Solo', age: 50, familyFlags: ['cancer'] }));
    await openDashboard('solo');
    expect(within(band()).getByText(/Cancer/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: words.seeInTree })).toBeNull();
  });
});

describe('Recent check-ins', () => {
  it('says so when there are none yet', async () => {
    await openDashboard();

    expect(screen.getByRole('header', { name: 'Recent check-ins' })).toBeOnTheScreen();
    expect(screen.getByText('No check-ins yet.')).toBeOnTheScreen();
    expect(screen.queryByTestId('checkin-row')).not.toBeOnTheScreen();
  });

  it('shows the last three, newest first, and the way to the rest', async () => {
    for (let days = 1; days <= 5; days++) await checkin('papa', days, `Complaint ${days}`, 'green');
    await openDashboard();

    const rows = screen.getAllByTestId('checkin-row');
    expect(rows).toHaveLength(3);
    rows.forEach((row, i) => expect(within(row).getByText(`Complaint ${i + 1}`)).toBeOnTheScreen());

    await press(words.allCheckins);
    expect(await screen.findByText('Another screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/history');
    expect(screen).toHaveSearchParams({ memberId: 'papa', at: expect.any(String) });
  });

  it('does not offer the rest when there is no more', async () => {
    for (let days = 1; days <= 3; days++) await checkin('papa', days, `Complaint ${days}`, 'green');
    await openDashboard();
    expect(screen.queryByRole('button', { name: words.allCheckins })).toBeNull();
  });

  it("shows only this person's check-ins", async () => {
    await checkin('papa', 2, 'Papa headache', 'green');
    await checkin('plain', 1, 'Meera cough', 'red');
    await openDashboard();

    expect(screen.getByText('Papa headache')).toBeOnTheScreen();
    expect(screen.queryByText('Meera cough')).not.toBeOnTheScreen();
  });

  it('says each result in words beside its lamp, so colour is never alone', async () => {
    await checkin('papa', 1, 'Yellow one', 'yellow');
    await checkin('papa', 2, 'Red one', 'red');
    await checkin('papa', 3, 'Open one', null);
    await openDashboard();

    const [yellow, red, open] = screen.getAllByTestId('checkin-row');
    expect(within(yellow).getByText('Watch closely')).toBeOnTheScreen();
    expect(within(red).getByText('Urgent')).toBeOnTheScreen();
    expect(within(open).getByText('Not finished')).toBeOnTheScreen();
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
    expect(complaint.props.numberOfLines).toBe(2);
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

    await fireEvent.press(screen.getByRole('button', { name: /^Care at home, Headache/ }));

    expect(await screen.findByText(`Result stand-in for ${id}`)).toBeOnTheScreen();
    expect(screen).toHavePathname(`/result/${id}`);
    // It is being looked at again, so the lamp does not come on as if it were new.
    expect(screen).toHaveSearchParams({ id, from: 'history' });
  });

  it('names a finished row in words for a screen reader, with a hint', async () => {
    await checkin('papa', 3, 'Headache', 'red');
    await openDashboard();

    const row = screen.getByRole('button', { name: 'Urgent, Headache, 3 days ago, AI check-in' });
    expect(row.props.accessibilityHint).toMatch(/result/i);
  });

  it('goes back into a check-in that was never finished', async () => {
    const id = await checkin('papa', 3, 'Headache', null);
    await openDashboard();
    await press(/^Not finished/);
    expect(await screen.findByText('Chat stand-in for papa')).toBeOnTheScreen();
    expect(screen).toHaveSearchParams({ id: 'papa', checkin: id });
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

    expect(await screen.findByRole('header', { name: words.missing })).toBeOnTheScreen();
    expect(screen.queryByText(TITLE)).not.toBeOnTheScreen();
    await press('Back');
    await waitFor(() => expect(screen).toHavePathname('/family'));
  });
});

describe('When the page cannot be read', () => {
  it('says so, rather than showing a blank page, and tries again on request', async () => {
    const failing = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await renderScreens(routes, '/member/papa');

    expect(await screen.findByText(words.failed)).toBeOnTheScreen();
    expect(screen.queryByText(TITLE)).not.toBeOnTheScreen();

    failing.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('header', { name: TITLE })).toBeOnTheScreen();
    expect(screen.queryByText(words.failed)).not.toBeOnTheScreen();
  });

  it('shows Try again as busy while it reads again, so a second tap is not needed', async () => {
    const failing = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await renderScreens(routes, '/member/papa');
    await screen.findByText(words.failed);
    failing.mockReturnValue(new Promise(() => undefined));

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('button', { name: 'Try again' })).toBeBusy();
    expect(screen.getByText(words.failed)).toBeOnTheScreen();
  });

  it('offers Back as well', async () => {
    jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await renderScreens(routes, '/member/papa');
    await screen.findByText(words.failed);

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });

  it('keeps showing the last good page, and says it could not refresh, when a later read fails', async () => {
    await openDashboard();
    const failing = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));

    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    await fireEvent.press(await screen.findByText('Go back without saving'));

    expect(await screen.findByText(words.stale)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: TITLE })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Papa' })).toBeOnTheScreen();

    failing.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(screen.queryByText(words.stale)).not.toBeOnTheScreen());
  });

  it('shows Try again on that notice as busy while it reads again', async () => {
    await openDashboard();
    const failing = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    await fireEvent.press(await screen.findByText('Go back without saving'));
    await screen.findByText(words.stale);
    failing.mockReturnValue(new Promise(() => undefined));

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('button', { name: 'Try again' })).toBeBusy();
    // Still the last good page underneath while it tries.
    expect(screen.getByRole('header', { name: 'Papa' })).toBeOnTheScreen();
  });

  it('does not show that notice when every read has worked', async () => {
    await openDashboard();

    expect(screen.queryByText(words.stale)).not.toBeOnTheScreen();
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

  it('goes to the Family screen when the page was opened with nothing underneath', async () => {
    await openDashboard();

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });
});

describe('Prescriptions', () => {
  const add = (memberId: string, visitDate: string, rest: object = {}) =>
    addPrescription(
      db,
      { memberId, visitDate, doctor: '', medicines: [], notes: '', photoPath: null, ...rest },
      { newId: () => `rx-${memberId}-${visitDate}`, now: () => '2026-10-30T09:00:00.000Z' },
    );

  it('lists them newest visit first, with doctor, medicines and what the doctor said, each heard as one row', async () => {
    await add('papa', '2026-08-01', { doctor: 'Dr Rao', medicines: ['Medicine C'] });
    await add('papa', '2026-10-12', { doctor: 'Dr Sharma', medicines: ['Medicine A', 'Medicine B'], notes: 'Come back in a week', photoPath: 'file:///docs/a.jpg' });
    await add('dadi', '2026-10-13', { doctor: 'Dr Not Papa' });
    await openDashboard();

    expect(screen.getAllByTestId('prescription-row').map((row) => row.props.accessibilityLabel)).toEqual([
      'Prescription from 12 Oct 2026, Dr Sharma, Medicine A, Medicine B, Come back in a week, With a photo',
      'Prescription from 1 Aug 2026, Dr Rao, Medicine C',
    ]);
    expect(screen.getByText('Come back in a week')).toBeOnTheScreen();
  });

  it('opens one from anywhere on its row', async () => {
    await add('papa', '2026-10-12');
    await openDashboard();
    await fireEvent.press(screen.getByTestId('prescription-row'));
    expect(await screen.findByText('Another screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/prescription/rx-papa-2026-10-12');
  });

  it('shows three, then all when asked', async () => {
    for (let day = 11; day <= 15; day++) await add('papa', `2026-10-${day}`);
    await openDashboard();
    expect(screen.getAllByTestId('prescription-row')).toHaveLength(3);
    await press(rxWords.showAll(5));
    expect(screen.getAllByTestId('prescription-row')).toHaveLength(5);
  });

  it('offers to add one for this person even when there are none', async () => {
    await openDashboard();
    expect(screen.getByText(rxWords.none)).toBeOnTheScreen();
    await press(rxWords.add);
    expect(await screen.findByText('Another screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/prescription/new');
    expect(screen).toHaveSearchParams({ memberId: 'papa' });
  });
});

describe('For every reader', () => {
  const window = Dimensions.get('window');
  afterEach(async () => act(async () => Dimensions.set({ window })));

  it('has no English left in it in Hindi, but for names and what the family typed', async () => {
    await saveMember(db, { ...papa, relation: 'Papa', conditions: ['Diabetes'], medicines: [], allergies: ['Dust'], bloodGroup: undefined });
    await saveMember(db, { ...dadi, relation: 'Dadi' });
    await checkin('papa', 3, '', 'green', true);
    await renderScreens({ ...routes, _layout: layoutIn('Hindi') }, '/member/papa');
    await screen.findByText(personCopy('Hindi').doctorTitle);

    const said: string[] = [];
    const walk = (node: unknown) => {
      if (typeof node === 'string') said.push(node);
      else if (Array.isArray(node)) node.forEach(walk);
      else if (node !== null && typeof node === 'object') walk((node as { children?: unknown }).children);
    };
    walk(screen.toJSON());
    expect(said.length).toBeGreaterThan(20);
    expect(said.filter((text) => /[A-Za-z]{2,}/.test(text) && !['Papa', 'Dadi', 'Meera', 'index'].includes(text) && !/Papa|Dadi/.test(text))).toEqual([]);
  });

  it('is one column of whole words on a narrow phone with large text', async () => {
    Dimensions.set({ window: { ...window, width: 320, fontScale: Math.fround(1.3) } });
    await checkin('papa', 3, 'Headache', 'red');
    await openDashboard();

    expect(screen.queryByTestId('family-history-faces', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('screen-backdrop', { includeHiddenElements: true })).toBeNull();
    expect(StyleSheet.flatten(screen.getByTestId('checkin-row').props.style).flexDirection).not.toBe('row');
    expect(screen.getByRole('button', { name: 'Start a care chat' })).toBeOnTheScreen();
  });
});
