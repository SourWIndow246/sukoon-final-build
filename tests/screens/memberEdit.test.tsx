// The add / edit member screen, run for real: real expo-router navigation, the real kit, and a
// real in-memory database. Every test acts the way a person would (type, tap, go on, save) and
// then checks what is on the screen and what ended up on the phone.

import { BackHandler, Dimensions, Keyboard, ScrollView, StyleSheet, Text as NativeText } from 'react-native';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { getAnimatedStyle } from 'react-native-reanimated';

import Family from '../../app/(tabs)/family';
import MemberEdit from '../../app/member/edit';
import Paywall from '../../app/paywall';
import type { OpenDb } from '../../src/db/Db';
import { getMember, listMembers, saveMember } from '../../src/db/members';
import { setSetting } from '../../src/db/settings';
import type { Member } from '../../src/domain/types';
import { member } from '../db/fixtures';
import { keyboard, onAndroid } from '../ui/keyboardEvents';
import { closeDb, freshDb } from './currentDb';
import { renderScreens } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
// The native module behind randomUUID does not exist under Jest, so Node's stands in.
jest.mock('expo-crypto', () => ({
  randomUUID: () => (jest.requireActual('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

let db: OpenDb;

function MemberPage() {
  return <NativeText>Member page stand-in</NativeText>;
}

const routes = {
  '(tabs)/family': Family,
  paywall: Paywall,
  'member/edit': MemberEdit,
  'member/[id]': MemberPage,
};

const STEP_ONE = 'Step 1 of 2 · The basics';
const STEP_TWO = 'Step 2 of 2 · Health background';

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;

/** From the Family screen, the way a person gets here: tap to add somebody. */
async function openNew() {
  await renderScreens(routes, '/family');
  await fireEvent.press(await screen.findByRole('button', { name: /Add (your first|a) family member/ }));
  await screen.findByText(STEP_ONE);
}

/** Straight to the editor for one person, with nothing behind it (like a link would). */
async function openEdit(id: string) {
  await renderScreens(routes, `/member/edit?id=${id}`);
  await screen.findByText(STEP_ONE);
}

async function type(label: string, text: string) {
  await fireEvent.changeText(screen.getByLabelText(label), text);
}

async function press(name: string | RegExp, role: 'button' | 'checkbox' = 'button') {
  await fireEvent.press(screen.getByRole(role, { name }));
}

/** A tap that does not wait for the screen to redraw: the same tap an accessibility click makes. */
function quickTap(element: { props: Record<string, unknown> }): void {
  const onClick = element.props.onClick as (event: unknown) => void;
  onClick({ nativeEvent: {}, currentTarget: element, target: element });
}

async function fillBasics(name = 'Papa', age = '62') {
  await type('Name', name);
  await type('Age', age);
}

async function goToHealth(name = 'Papa', age = '62') {
  await fillBasics(name, age);
  await press('Next');
  await screen.findByText(STEP_TWO);
}

const section = (key: string) => within(screen.getByTestId(`field-${key}`));

async function seedFamily() {
  await saveMember(db, member({ id: 'grandma', name: 'Grandma', age: 80, face: 7, createdAt: '2026-01-01T00:00:00.000Z' }));
  await saveMember(
    db,
    member({ id: 'papa', name: 'Papa', age: 55, face: 2, parentIds: ['grandma'], createdAt: '2026-01-02T00:00:00.000Z' }),
  );
  await saveMember(db, member({ id: 'mummy', name: 'Mummy', age: 52, face: 3, createdAt: '2026-01-03T00:00:00.000Z' }));
  await saveMember(
    db,
    member({ id: 'aarav', name: 'Aarav', age: 7, kind: 'Child', face: 0, parentIds: ['papa'], createdAt: '2026-01-04T00:00:00.000Z' }),
  );
}

async function onlyMember(): Promise<Member> {
  const all = await listMembers(db);
  expect(all).toHaveLength(1);
  return all[0];
}

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Add a member: step 1, the basics', () => {
  it('has the heading, the step name and every basic, each with a plain label', async () => {
    await openNew();

    expect(screen.getByRole('header', { name: 'A little about your loved one' })).toBeOnTheScreen();
    expect(screen.getByText(STEP_ONE)).toBeOnTheScreen();
    expect(screen.getByLabelText('Name')).toBeOnTheScreen();
    expect(screen.getByLabelText('Age')).toBeOnTheScreen();
    expect(screen.getByLabelText('Relation')).toBeOnTheScreen();
    for (const label of ['Female', 'Male', 'Other', 'Adult', 'Child']) {
      expect(screen.getByRole('button', { name: label })).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next' })).toBeOnTheScreen();
  });

  it('shows all twelve faces to pick from, with the first chosen and shown big', async () => {
    await openNew();

    expect(screen.getAllByRole('button', { name: /^Face \d+:/ })).toHaveLength(12);
    expect(screen.getByRole('button', { name: /^Face 1:/ })).toBeSelected();
    expect(within(screen.getByTestId('face-preview')).getByRole('image', { name: /^Face 1:/ })).toBeOnTheScreen();
  });

  it('rings the face that is picked and shows it in the big preview', async () => {
    await openNew();

    await press(/^Face 6:/);

    expect(screen.getByRole('button', { name: /^Face 6:/ })).toBeSelected();
    expect(screen.getByRole('button', { name: /^Face 1:/ })).not.toBeSelected();
    expect(within(screen.getByTestId('face-preview')).getByRole('image', { name: /^Face 6:/ })).toBeOnTheScreen();
  });

  it('offers the quick relations and fills the relation from a tap', async () => {
    await openNew();
    const quick = section('relation');

    for (const relation of ['Papa', 'Mummy', 'Dadi', 'Dada', 'Nani', 'Nana', 'Son', 'Daughter', 'Husband', 'Wife', 'Self']) {
      expect(quick.getByRole('button', { name: relation })).toBeOnTheScreen();
    }
    await fireEvent.press(quick.getByRole('button', { name: 'Dadi' }));

    expect(screen.getByLabelText('Relation')).toHaveDisplayValue('Dadi');
    expect(quick.getByRole('button', { name: 'Dadi' })).toBeSelected();
  });

  it('lets any other relation be typed', async () => {
    await openNew();

    await type('Relation', 'Chacha');

    expect(screen.getByLabelText('Relation')).toHaveDisplayValue('Chacha');
    expect(section('relation').getByRole('button', { name: 'Papa' })).not.toBeSelected();
  });

  it('picks a gender with big chips', async () => {
    await openNew();

    await press('Female');
    expect(screen.getByRole('button', { name: 'Female' })).toBeSelected();

    await press('Male');
    expect(screen.getByRole('button', { name: 'Male' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Female' })).not.toBeSelected();
  });

  it('takes only digits in the age', async () => {
    await openNew();

    await type('Age', '6a2.');

    expect(screen.getByLabelText('Age')).toHaveDisplayValue('62');
  });

  it('chooses Adult for 18 and over and Child under 18, until the user picks for themself', async () => {
    await openNew();
    expect(screen.getByRole('button', { name: 'Adult' })).toBeSelected();

    await type('Age', '7');
    expect(screen.getByRole('button', { name: 'Child' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Adult' })).not.toBeSelected();

    await type('Age', '62');
    expect(screen.getByRole('button', { name: 'Adult' })).toBeSelected();

    await press('Child');
    await type('Age', '70');
    expect(screen.getByRole('button', { name: 'Child' })).toBeSelected();
  });
});

describe('Add a member: asking for the name and age', () => {
  it('asks for a name right under the name field, and saves nothing', async () => {
    await openNew();
    await type('Age', '62');

    await press('Save');

    expect(await section('name').findByText('Please enter a name')).toBeOnTheScreen();
    expect(screen.queryByText(/Please enter an age/)).not.toBeOnTheScreen();
    expect(await listMembers(db)).toEqual([]);
    expect(screen).toHavePathname('/member/edit');
  });

  it('asks for an age between 0 and 120 right under the age field', async () => {
    await openNew();
    await fillBasics('Papa', '150');

    await press('Save');

    expect(await section('age').findByText('Please enter an age between 0 and 120')).toBeOnTheScreen();
    expect(await listMembers(db)).toEqual([]);
  });

  it('asks for a name shorter than 40 characters', async () => {
    await openNew();
    await fillBasics('N'.repeat(41), '62');

    await press('Save');

    expect(await section('name').findByText('Please use 40 letters or fewer')).toBeOnTheScreen();
  });

  it('scrolls back to the top so the complaint under the name is in view', async () => {
    await openNew();
    const scrollTo = (ScrollView as unknown as { prototype: { scrollTo: jest.Mock } }).prototype.scrollTo;
    scrollTo.mockClear();

    await press('Save');

    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: false });
  });

  it('shows no complaint before the user has tried to go on', async () => {
    await openNew();

    expect(screen.queryByText('Please enter a name')).not.toBeOnTheScreen();
    expect(screen.queryByText(/Please enter an age/)).not.toBeOnTheScreen();
  });

  it('takes the complaint away as soon as the field is put right', async () => {
    await openNew();
    await press('Save');
    expect(await screen.findByText('Please enter a name')).toBeOnTheScreen();

    await type('Name', 'Papa');

    expect(screen.queryByText('Please enter a name')).not.toBeOnTheScreen();
    expect(screen.getByText('Please enter an age between 0 and 120')).toBeOnTheScreen();
  });

  it('checks the basics before Next, and stays on step 1', async () => {
    await openNew();

    await press('Next');

    expect(await screen.findByText('Please enter a name')).toBeOnTheScreen();
    expect(screen.getByText(STEP_ONE)).toBeOnTheScreen();
    expect(screen.queryByText(STEP_TWO)).not.toBeOnTheScreen();
  });
});

describe('Add a member: saving from step 1 alone', () => {
  it('saves a valid member with empty lists, goes back to Family and says the profile is ready', async () => {
    await openNew();
    await fillBasics('Papa', '62');

    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await screen.findByText('Profile ready. Add a report, or skip for now.')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: /^Papa/ })).toBeOnTheScreen();

    const saved = await onlyMember();
    expect(saved).toMatchObject({
      name: 'Papa',
      age: 62,
      gender: 'Unspecified',
      kind: 'Adult',
      face: 0,
      relation: '',
      conditions: [],
      allergies: [],
      medicines: [],
      vaccines: '',
      familyFlags: [],
      parentIds: [],
    });
    expect(saved.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Number.isNaN(Date.parse(saved.createdAt))).toBe(false);
    expect('heightCm' in saved).toBe(false);
    expect('bloodGroup' in saved).toBe(false);
  });

  it('saves the face, name, age, gender, relation and kind that were picked', async () => {
    await openNew();
    await press(/^Face 5:/);
    await fillBasics('  Aarav ', '7');
    await press('Male');
    await fireEvent.press(section('relation').getByRole('button', { name: 'Son' }));

    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await onlyMember()).toMatchObject({
      face: 4,
      name: 'Aarav',
      age: 7,
      gender: 'Male',
      relation: 'Son',
      kind: 'Child',
    });
  });

  it('saves one person even when Save is pressed twice', async () => {
    await openNew();
    await fillBasics();

    // Two taps in the same moment, before the screen has had time to draw "saving".
    const save = screen.getByRole('button', { name: 'Save' });
    await act(async () => {
      quickTap(save);
      quickTap(save);
    });

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await listMembers(db)).toHaveLength(1);
  });

  it('keeps everything and says so when the member could not be saved, then saves on a second try', async () => {
    await openNew();
    await fillBasics();
    const failing = jest.spyOn(db, 'tx').mockRejectedValueOnce(new Error('disk full'));

    await press('Save');

    expect(await screen.findByText('We could not save. Please try again.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/member/edit');
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Papa');
    expect(await listMembers(db)).toEqual([]);

    failing.mockRestore();
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await listMembers(db)).toHaveLength(1);
  });

  it('returns to the Family screen when it was opened with nothing behind it', async () => {
    await renderScreens(routes, '/member/edit');
    await screen.findByText(STEP_ONE);
    await fillBasics();

    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await listMembers(db)).toHaveLength(1);
  });
});

describe('Step 2, the health background', () => {
  it('goes on with Next and back with Back, keeping what was typed', async () => {
    await openNew();
    await goToHealth('Papa', '62');

    expect(screen.queryByText(STEP_ONE)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Name')).not.toBeOnTheScreen();
    // Announced to a screen reader as the step changes.
    expect(screen.getByText(STEP_TWO)).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeOnTheScreen();

    await press('Back');

    expect(await screen.findByText(STEP_ONE)).toBeOnTheScreen();
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Papa');
    expect(screen.getByLabelText('Age')).toHaveDisplayValue('62');
    expect(screen.queryByText(STEP_TWO)).not.toBeOnTheScreen();
  });

  it('puts the keyboard away as it moves on', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await openNew();
    await fillBasics();
    dismiss.mockClear();

    await press('Next');

    expect(dismiss).toHaveBeenCalled();
  });

  it('slides the steps sideways and fills the second dot', async () => {
    await openNew();
    const track = screen.getByTestId('step-pager-track');
    const secondDot = screen.getByTestId('step-dot-fill-1', { includeHiddenElements: true });
    const slid = () => (animatedStyleOf(track).transform as { translateX: number }[])[0].translateX;
    expect(slid()).toBeCloseTo(0, 5);
    expect(animatedStyleOf(secondDot).opacity).toBe(0);

    await goToHealth();

    await waitFor(() => expect(slid()).toBeCloseTo(-Dimensions.get('window').width, 0), { timeout: 4000 });
    await waitFor(() => expect(animatedStyleOf(secondDot).opacity).toBe(1), { timeout: 4000 });
  });

  it('goes back to step 1 on the phone back button, rather than closing the form', async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    await openNew();
    await goToHealth();

    const handlers = listen.mock.calls.map(([, handler]) => handler);
    const goBack = handlers[handlers.length - 1];
    let handled: boolean | null | undefined;
    await act(async () => {
      handled = goBack({} as never);
    });

    expect(handled).toBe(true);
    expect(await screen.findByText(STEP_ONE)).toBeOnTheScreen();
    expect(screen).toHavePathname('/member/edit');
  });

  it('saves everything that was added', async () => {
    await openNew();
    await goToHealth('Papa', '62');

    await type('Height (cm)', '170');
    await type('Weight (kg)', '72.5');
    await fireEvent.press(section('bloodGroup').getByRole('button', { name: 'O+' }));
    await fireEvent.press(section('conditions').getByRole('button', { name: 'Diabetes' }));
    await type('Health condition', 'Arthritis');
    await fireEvent.press(section('conditions').getByRole('button', { name: 'Add' }));
    await fireEvent.press(section('allergies').getByRole('button', { name: 'Penicillin' }));
    await type('Medicine', 'Metformin');
    await fireEvent.press(section('medicines').getByRole('button', { name: 'Add' }));
    await type('Vaccination notes', 'Flu shot in 2025.\nTetanus booster due.');
    await fireEvent.press(section('familyFlags').getByRole('button', { name: 'Thyroid' }));
    await fireEvent.press(section('familyFlags').getByRole('button', { name: 'Hypertension' }));
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await screen.findByText('Profile ready. Add a report, or skip for now.')).toBeOnTheScreen();
    expect(await onlyMember()).toMatchObject({
      name: 'Papa',
      age: 62,
      heightCm: 170,
      weightKg: 72.5,
      bloodGroup: 'O+',
      conditions: ['Diabetes', 'Arthritis'],
      allergies: ['Penicillin'],
      medicines: ['Metformin'],
      vaccines: 'Flu shot in 2025.\nTetanus booster due.',
      familyFlags: ['thyroid', 'hypertension'],
    });
  });

  it('suggests the common conditions and allergies, and nothing for medicines', async () => {
    await openNew();
    await goToHealth();

    for (const name of ['Diabetes', 'BP', 'Thyroid', 'Asthma', 'Heart disease', 'Fatty liver']) {
      expect(section('conditions').getByRole('button', { name })).toBeOnTheScreen();
    }
    for (const name of ['Penicillin', 'Sulfa', 'Peanuts', 'Dust', 'Lactose']) {
      expect(section('allergies').getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(section('medicines').getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual(['Add']);
  });

  it('offers the eight blood groups and "Don\'t know", with "Don\'t know" until one is picked', async () => {
    await openNew();
    await goToHealth();
    const groups = section('bloodGroup');

    for (const name of ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−']) {
      expect(groups.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(groups.getByRole('button', { name: "Don't know" })).toBeSelected();

    await fireEvent.press(groups.getByRole('button', { name: 'AB−' }));
    expect(groups.getByRole('button', { name: 'AB−' })).toBeSelected();
    expect(groups.getByRole('button', { name: "Don't know" })).not.toBeSelected();

    await fireEvent.press(groups.getByRole('button', { name: "Don't know" }));
    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect('bloodGroup' in (await onlyMember())).toBe(false);
  });

  it('asks about the family only for adults', async () => {
    await openNew();
    await goToHealth('Papa', '62');
    expect(screen.getByTestId('field-familyFlags')).toBeOnTheScreen();
    for (const flag of ['Diabetes', 'Hypertension', 'Heart disease', 'Thyroid', 'Cancer', 'Mental health']) {
      expect(section('familyFlags').getByRole('button', { name: flag })).toBeOnTheScreen();
    }

    await press('Back');
    await type('Age', '9');
    await press('Next');
    await screen.findByText(STEP_TWO);

    expect(screen.queryByTestId('field-familyFlags')).not.toBeOnTheScreen();
  });

  it('does not keep family flags for someone who ends up a child', async () => {
    await openNew();
    await goToHealth('Papa', '62');
    await fireEvent.press(section('familyFlags').getByRole('button', { name: 'Cancer' }));
    await press('Back');
    await press('Child');
    await press('Next');
    await screen.findByText(STEP_TWO);
    expect(screen.queryByTestId('field-familyFlags')).not.toBeOnTheScreen();

    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect((await onlyMember()).familyFlags).toEqual([]);
  });

  it('ignores a height or weight that is only a full stop', async () => {
    await openNew();
    await goToHealth();

    await type('Height (cm)', '.');
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect('heightCm' in (await onlyMember())).toBe(false);
  });
});

describe('Parents in the app', () => {
  beforeEach(seedFamily);

  const parentNames = () =>
    section('parents')
      .getAllByRole('checkbox')
      .map((box) => box.props.accessibilityLabel as string);

  it('shows the others with their faces and names', async () => {
    await openNew();
    await goToHealth('Baby', '1');

    expect(parentNames()).toEqual(['Grandma', 'Papa', 'Mummy', 'Aarav']);
    const papa = section('parents').getByRole('checkbox', { name: 'Papa' });
    expect(within(papa).getByRole('image', { name: /^Face 3:/ })).toBeOnTheScreen();
    expect(within(papa).getByText('Papa')).toBeOnTheScreen();
  });

  it('links up to two parents and saves them', async () => {
    await openNew();
    await goToHealth('Baby', '1');

    await fireEvent.press(section('parents').getByRole('checkbox', { name: 'Papa' }));
    await fireEvent.press(section('parents').getByRole('checkbox', { name: 'Mummy' }));
    expect(section('parents').getByRole('checkbox', { name: 'Papa' })).toBeChecked();
    expect(section('parents').getByRole('checkbox', { name: 'Mummy' })).toBeChecked();

    // A third is not taken: two is the most.
    await fireEvent.press(section('parents').getByRole('checkbox', { name: 'Grandma' }));
    expect(section('parents').getByRole('checkbox', { name: 'Grandma' })).not.toBeChecked();
    expect(section('parents').getByText('Two parents picked. Tap one to take it off.')).toBeOnTheScreen();

    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    const baby = (await listMembers(db)).find((m) => m.name === 'Baby');
    expect(baby?.parentIds).toEqual(['papa', 'mummy']);
  });

  it('lets a parent be taken off again, which makes room for another', async () => {
    await openNew();
    await goToHealth('Baby', '1');
    await fireEvent.press(section('parents').getByRole('checkbox', { name: 'Papa' }));
    await fireEvent.press(section('parents').getByRole('checkbox', { name: 'Mummy' }));

    await fireEvent.press(section('parents').getByRole('checkbox', { name: 'Papa' }));
    await fireEvent.press(section('parents').getByRole('checkbox', { name: 'Grandma' }));

    expect(section('parents').getByRole('checkbox', { name: 'Papa' })).not.toBeChecked();
    expect(section('parents').getByRole('checkbox', { name: 'Grandma' })).toBeChecked();
    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    const baby = (await listMembers(db)).find((m) => m.name === 'Baby');
    expect(baby?.parentIds).toEqual(['mummy', 'grandma']);
  });

  it('leaves out the member themself and anyone whose link would make a loop', async () => {
    await openEdit('grandma');
    await press('Next');
    await screen.findByText(STEP_TWO);

    // Papa is Grandma's child and Aarav her grandchild: neither can be her parent.
    expect(parentNames()).toEqual(['Mummy']);
  });

  it('offers a grandparent and the unrelated to a child, but not the child to their own parent', async () => {
    await openEdit('papa');
    await press('Next');
    await screen.findByText(STEP_TWO);

    expect(parentNames()).toEqual(['Grandma', 'Mummy']);
  });
});

describe('Parents in the app, with nobody else in it', () => {
  it('says so when nobody else is in the app yet', async () => {
    await openNew();
    await goToHealth('Papa', '62');

    expect(section('parents').getByText('No one else is in the app yet.')).toBeOnTheScreen();
    expect(section('parents').queryAllByRole('checkbox')).toEqual([]);
  });
});

describe('Edit a member', () => {
  const papa = member({
    id: 'papa',
    name: 'Papa',
    age: 62,
    gender: 'Male',
    kind: 'Adult',
    face: 2,
    relation: 'Papa',
    heightCm: 170,
    weightKg: 72.5,
    bloodGroup: 'B+',
    conditions: ['Diabetes'],
    allergies: ['Dust'],
    medicines: ['Metformin'],
    vaccines: 'Flu 2025',
    familyFlags: ['thyroid'],
    parentIds: ['grandma'],
    createdAt: '2026-03-04T05:06:07.000Z',
  });

  beforeEach(async () => {
    await saveMember(db, member({ id: 'grandma', name: 'Grandma', age: 85, face: 7 }));
    await saveMember(db, member({ id: 'mummy', name: 'Mummy', age: 58, face: 3 }));
    await saveMember(db, papa);
    await saveMember(db, member({ id: 'aarav', name: 'Aarav', age: 30, face: 0, parentIds: ['papa'] }));
  });

  it('fills the form with what is saved', async () => {
    await openEdit('papa');

    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Papa');
    expect(screen.getByLabelText('Age')).toHaveDisplayValue('62');
    expect(screen.getByRole('button', { name: 'Male' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Adult' })).toBeSelected();
    expect(screen.getByLabelText('Relation')).toHaveDisplayValue('Papa');
    expect(screen.getByRole('button', { name: /^Face 3:/ })).toBeSelected();
    expect(within(screen.getByTestId('face-preview')).getByRole('image', { name: /^Face 3:/ })).toBeOnTheScreen();

    await press('Next');
    await screen.findByText(STEP_TWO);
    expect(screen.getByLabelText('Height (cm)')).toHaveDisplayValue('170');
    expect(screen.getByLabelText('Weight (kg)')).toHaveDisplayValue('72.5');
    expect(section('bloodGroup').getByRole('button', { name: 'B+' })).toBeSelected();
    expect(section('conditions').getByRole('button', { name: 'Remove Diabetes' })).toBeOnTheScreen();
    expect(section('allergies').getByRole('button', { name: 'Remove Dust' })).toBeOnTheScreen();
    expect(section('medicines').getByRole('button', { name: 'Remove Metformin' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Vaccination notes')).toHaveDisplayValue('Flu 2025');
    expect(section('familyFlags').getByRole('button', { name: 'Thyroid' })).toBeSelected();
    expect(section('parents').getByRole('checkbox', { name: 'Grandma' })).toBeChecked();
    expect(section('parents').getByRole('checkbox', { name: 'Mummy' })).not.toBeChecked();
  });

  it('saves the changes, keeps the id and the day it was made, and says "Saved"', async () => {
    await renderScreens(routes, '/family');
    await fireEvent(await screen.findByRole('button', { name: /^Papa/ }), 'longPress');
    await fireEvent.press(within(await screen.findByTestId('sheet-panel')).getByRole('button', { name: 'Edit' }));
    await screen.findByText(STEP_ONE);

    await type('Name', 'Papaji');
    await type('Age', '63');
    await press(/^Face 9:/);
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await screen.findByText('Saved')).toBeOnTheScreen();
    expect(screen.queryByText('Profile ready. Add a report, or skip for now.')).not.toBeOnTheScreen();
    expect(await listMembers(db)).toHaveLength(4);
    expect(await getMember(db, 'papa')).toMatchObject({
      id: 'papa',
      createdAt: '2026-03-04T05:06:07.000Z',
      name: 'Papaji',
      age: 63,
      face: 8,
      // Untouched fields stay as they were.
      gender: 'Male',
      relation: 'Papa',
      heightCm: 170,
      bloodGroup: 'B+',
      conditions: ['Diabetes'],
      vaccines: 'Flu 2025',
      familyFlags: ['thyroid'],
      parentIds: ['grandma'],
    });
  });

  it('changes the parent links and leaves the links of everyone else alone', async () => {
    await openEdit('papa');
    await press('Next');
    await screen.findByText(STEP_TWO);

    await fireEvent.press(section('parents').getByRole('checkbox', { name: 'Grandma' }));
    await fireEvent.press(section('parents').getByRole('checkbox', { name: 'Mummy' }));
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect((await getMember(db, 'papa'))?.parentIds).toEqual(['mummy']);
    // Aarav is still Papa's child.
    expect((await getMember(db, 'aarav'))?.parentIds).toEqual(['papa']);
  });

  it('lets go of a saved parent whose link would now make a loop', async () => {
    // Damaged data: Grandma lists her own child Papa as her parent. Papa cannot stay one.
    await saveMember(db, member({ id: 'grandma', name: 'Grandma', age: 85, face: 7, parentIds: ['papa'] }));
    await openEdit('grandma');
    await press('Next');
    await screen.findByText(STEP_TWO);
    expect(section('parents').queryByRole('checkbox', { name: 'Papa' })).not.toBeOnTheScreen();
    expect(section('parents').getByRole('checkbox', { name: 'Mummy' })).not.toBeChecked();

    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect((await getMember(db, 'grandma'))?.parentIds).toEqual([]);
  });

  it('can empty a list and clear a measurement', async () => {
    await openEdit('papa');
    await press('Next');
    await screen.findByText(STEP_TWO);

    await press('Remove Diabetes');
    await type('Height (cm)', '');
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    const saved = await getMember(db, 'papa');
    expect(saved?.conditions).toEqual([]);
    expect(saved && 'heightCm' in saved).toBe(false);
  });

  it('says it could not find the person for an unknown id, and goes back from the Back button', async () => {
    await renderScreens(routes, '/family');
    await screen.findByRole('button', { name: /^Papa/ });
    await act(async () => {
      router.push('/member/edit?id=ghost');
    });

    expect(await screen.findByText("We couldn't find this person.")).toBeOnTheScreen();
    expect(screen.queryByText(STEP_ONE)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Name')).not.toBeOnTheScreen();

    await press('Back');

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });

  it('goes to the Family screen from that Back button when there is nothing behind', async () => {
    await renderScreens(routes, '/member/edit?id=ghost');

    await fireEvent.press(await screen.findByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });
});

describe('The free plan', () => {
  async function addFive() {
    for (let i = 1; i <= 5; i++) {
      await saveMember(db, member({ id: `m${i}`, name: `Person ${i}`, age: 30 + i }));
    }
  }

  it('sends a new member to the paywall when the five free places are taken', async () => {
    await addFive();
    await renderScreens(routes, '/member/edit');

    expect(await screen.findByRole('button', { name: 'Try Plus (demo — no charge)' })).toBeOnTheScreen();
    expect(screen).toHavePathname('/paywall');
    expect(screen.queryByText(STEP_ONE)).not.toBeOnTheScreen();
  });

  it('opens the form for the fifth member', async () => {
    for (let i = 1; i <= 4; i++) await saveMember(db, member({ id: `m${i}`, name: `Person ${i}`, age: 30 + i }));

    await renderScreens(routes, '/member/edit');

    expect(await screen.findByText(STEP_ONE)).toBeOnTheScreen();
  });

  it('opens the form for a sixth member once Plus is on', async () => {
    await addFive();
    await setSetting(db, 'plus', '1');

    await renderScreens(routes, '/member/edit');

    expect(await screen.findByText(STEP_ONE)).toBeOnTheScreen();
  });

  it('still lets someone already in a full family be edited', async () => {
    await addFive();

    await renderScreens(routes, '/member/edit?id=m3');

    expect(await screen.findByText(STEP_ONE)).toBeOnTheScreen();
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Person 3');
  });
});

describe('When the form cannot open', () => {
  it('says so, rather than showing a blank form, and tries again on request', async () => {
    const failing = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await renderScreens(routes, '/member/edit');

    expect(await screen.findByText('We could not open this page.')).toBeOnTheScreen();
    expect(screen.queryByText(STEP_ONE)).not.toBeOnTheScreen();

    failing.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(STEP_ONE)).toBeOnTheScreen();
  });

  it('shows nothing of the form while the family is still being read', async () => {
    jest.spyOn(db, 'all').mockReturnValue(new Promise(() => undefined));
    await renderScreens(routes, '/member/edit');

    expect(screen.queryByText(STEP_ONE)).not.toBeOnTheScreen();
    expect(screen.queryByText("We couldn't find this person.")).not.toBeOnTheScreen();
    expect(screen.queryByText('We could not open this page.')).not.toBeOnTheScreen();
  });
});

// Under Android edge-to-edge the keyboard used to hide the Save / Next footer and, on step 2, the
// lower fields (final review I1). The editor now shrinks above the keyboard while it is open.
describe('The keyboard', () => {
  onAndroid();

  const aware = () => screen.getByTestId('member-editor-keyboard');
  const height = () => StyleSheet.flatten(aware().props.style).height;

  it('keeps Save and Next above the keyboard on step 1, and lets go once it closes', async () => {
    await openNew();
    await keyboard.layout(aware(), 800);

    await keyboard.show(300, 800);

    expect(height()).toBe(500);
    expect(within(aware()).getByLabelText('Name')).toBeOnTheScreen();
    expect(within(aware()).getByRole('button', { name: 'Next' })).toBeOnTheScreen();
    expect(within(aware()).getByRole('button', { name: 'Save' })).toBeOnTheScreen();

    await keyboard.hide();
    expect(height()).toBeUndefined();
  });

  it('keeps the lower health fields and Save above the keyboard on step 2', async () => {
    await openNew();
    await goToHealth();
    await screen.findByText(STEP_TWO);
    await keyboard.layout(aware(), 800);

    await keyboard.show(300, 800);

    expect(height()).toBe(500);
    expect(within(aware()).getByLabelText('Vaccination notes')).toBeOnTheScreen();
    expect(within(aware()).getByRole('button', { name: 'Save' })).toBeOnTheScreen();
  });
});
