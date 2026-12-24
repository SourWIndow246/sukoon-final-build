// The add / edit member screen, run for real: real expo-router navigation, the real kit, and a
// real in-memory database. Every test acts the way a person would (type, tap, go on, save) and
// then checks what is on the screen and what ended up on the phone.

import { BackHandler, Dimensions, Keyboard, ScrollView, StyleSheet, Text as NativeText, TextInput } from 'react-native';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { getAnimatedStyle } from 'react-native-reanimated';

import MemberEdit from '../../app/member/edit';
import type { OpenDb } from '../../src/db/Db';
import { getMember, listMembers, saveMember } from '../../src/db/members';
import type { Member } from '../../src/domain/types';
import { memberCopy } from '../../src/member/memberCopy';
import { formCopy } from '../../src/member/formCopy';
import { personCopy } from '../../src/member/dashboard/personCopy';
import { FACES, defaultFace } from '../../src/ui/faces';
import { member } from '../db/fixtures';
import { keyboard, onAndroid } from '../ui/keyboardEvents';
import { closeDb, freshDb } from './currentDb';
import { layoutIn, renderScreens } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
// The native module behind randomUUID does not exist under Jest, so Node's stands in.
jest.mock('expo-crypto', () => ({
  randomUUID: () => (jest.requireActual('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

let db: OpenDb;

const words = memberCopy('English');
const form = formCopy('English');
const Family = () => <NativeText>Family stand-in</NativeText>;

const routes = {
  '(tabs)/family': Family,
  'member/edit': MemberEdit,
};

const STEP_ONE = 'Step 1 of 2';
const STEP_TWO = 'Step 2 of 2';

// Reanimated's typings describe this Jest helper as taking nothing; at run time it reads the
// style a component is showing right now, animation included.
const animatedStyleOf = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;

/** Over another screen, the way a person gets here. */
async function openNew(query = '') {
  await renderScreens(routes, '/family');
  await screen.findByText('Family stand-in');
  await act(async () => router.push(`/member/edit${query}` as never));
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

/** Typing, and then leaving the field: only then is it known that the typing is done. */
async function typeAll(label: string, text: string) {
  await type(label, text);
  await fireEvent(screen.getByLabelText(label), 'blur');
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

/** The list of people a "Choose…" button opens. */
async function openPeople(button: string) {
  await press(button);
  return within(await screen.findByTestId('sheet-panel'));
}
const boxes = (sheet: { getAllByRole: typeof screen.getAllByRole }) => sheet.getAllByRole('checkbox').map((box) => (box.props.accessibilityLabel as string).split(',')[0]);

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
  it('says what is needed, and has every basic with a plain label', async () => {
    await openNew();

    expect(screen.getByRole('header', { name: 'Add a family member' })).toBeOnTheScreen();
    expect(screen.getByText('A little about your loved one')).toBeOnTheScreen();
    expect(screen.getByText(words.needed)).toBeOnTheScreen();
    for (const label of ['Name', 'Age', 'Relation to you']) expect(screen.getByLabelText(label)).toBeOnTheScreen();
    for (const label of ['Female', 'Male', 'Other', 'Save', 'Next', 'Close']) {
      expect(screen.getByRole('button', { name: label })).toBeOnTheScreen();
    }
  });

  it('gives a face that fits the age and the relation, so Nani is never a schoolboy', async () => {
    await openNew();
    const face = () => (screen.getByTestId('face-preview').props.accessibilityValue as { text: string }).text;

    await type('Age', '7');
    // Still typing: 72 is not a child for a moment on the way.
    expect(face()).toMatch(new RegExp(`^Face ${defaultFace(undefined) + 1}:`));
    await type('Age', '72');
    await fireEvent(screen.getByLabelText('Age'), 'blur');
    await fireEvent.press(section('relation').getByRole('button', { name: 'Nani' }));

    expect(face()).toMatch(new RegExp(`^Face ${defaultFace(72, 'Female') + 1}:`));
    expect(screen.getByRole('button', { name: 'Female' })).toBeSelected();
    await type('Name', 'Kamala');
    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await onlyMember()).toMatchObject({ face: defaultFace(72, 'Female'), gender: 'Female', relation: 'Nani' });
  });

  it('shows every face in a sheet, those of their age first, and keeps the one that is picked', async () => {
    await openNew();
    await type('Age', '72');
    await fireEvent(screen.getByLabelText('Age'), 'blur');
    await press(words.changeFace);

    const sheet = within(await screen.findByTestId('sheet-panel'));
    const faces = sheet.getAllByRole('button', { name: /^Face \d+:/ });
    expect(faces).toHaveLength(FACES.length);
    expect(faces[0].props.accessibilityLabel).toMatch(/grand/);
    await fireEvent.press(sheet.getByRole('button', { name: /^Face 6:/ }));
    await type('Age', '8');
    await fireEvent(screen.getByLabelText('Age'), 'blur');
    expect(screen.getByTestId('face-preview').props.accessibilityValue).toEqual({ text: expect.stringMatching(/^Face 6:/) });
  });

  it('offers the quick relations, then the rest of a big family, or any word typed', async () => {
    await openNew();
    const quick = section('relation');
    for (const relation of ['Papa', 'Mummy', 'Dadi', 'Dada', 'Nani', 'Nana', 'Brother', 'Sister', 'Son', 'Daughter', 'Husband', 'Wife', 'Me']) {
      expect(quick.getByRole('button', { name: relation })).toBeOnTheScreen();
    }
    expect(quick.queryByRole('button', { name: 'Chachi' })).toBeNull();
    await press(words.moreRelations);
    await fireEvent.press(quick.getByRole('button', { name: 'Chachi' }));
    expect(quick.getByRole('button', { name: 'Chachi' })).toBeSelected();

    await type('Relation to you', 'Bua ji');
    expect(quick.getByRole('button', { name: 'Chachi' })).not.toBeSelected();
    expect(screen.getByLabelText('Relation to you')).toHaveDisplayValue('Bua ji');
  });

  it('goes from box to box with the keyboard’s own key, whichever way the age is given', async () => {
    const focus = (TextInput as unknown as { prototype: { focus: jest.Mock } }).prototype.focus;
    /** The box the keyboard goes to when its own key is pressed in this one. */
    const after = async (label: string) => {
      focus.mockClear();
      expect(screen.getByLabelText(label).props.returnKeyType).toBe('next');
      await fireEvent(screen.getByLabelText(label), 'submitEditing');
      return focus.mock.contexts.map((box) => (box as { props: { accessibilityLabel: string } }).props.accessibilityLabel);
    };
    await openNew();
    expect(await after('Name')).toEqual(['Age']);
    await press(words.ageMode.months);
    expect(await after('Name')).toEqual(['Age']);

    await press(words.ageMode.birth);
    expect(await after('Name')).toEqual(['Day']);
    expect(await after('Day')).toEqual(['Month']);
    expect(await after('Month')).toEqual(['Year']);

    await press('In our memory');
    expect(await after('Name')).toEqual([words.livedTo]);
    expect(await after(words.livedTo)).toEqual(['Day']);
  });

  it('takes only digits in the age', async () => {
    await openNew();

    await type('Age', '6a2.');

    expect(screen.getByLabelText('Age')).toHaveDisplayValue('62');
  });

  it('works out adult or child from the age, and lets it be changed', async () => {
    await openNew();
    const kind = section('kind');
    expect(kind.getByText('Adult')).toBeOnTheScreen();
    await typeAll('Age', '7');
    expect(kind.getByText('Child')).toBeOnTheScreen();

    await press(words.toAdult);
    expect(kind.getByText('Adult')).toBeOnTheScreen();
    await typeAll('Age', '9');
    expect(kind.getByText('Adult')).toBeOnTheScreen();
  });

  it('keeps still while an age is typed: 72 is not a child at "7"', async () => {
    await openNew();
    await type('Age', '7');
    expect(section('kind').getByText('Adult')).toBeOnTheScreen();
    expect(screen.getByTestId('field-partners')).toBeOnTheScreen();
    await typeAll('Age', '72');
    expect(section('kind').getByText('Adult')).toBeOnTheScreen();

    // Touching anything else on the form also means the typing is done.
    await type('Age', '7');
    await press('Female');
    expect(section('kind').getByText('Child')).toBeOnTheScreen();
  });

  it('saves the age as typed to the end, though the field was never left', async () => {
    await openNew();
    await fillBasics('Aarav', '9');
    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await onlyMember()).toMatchObject({ age: 9, kind: 'Child', face: defaultFace(9) });
  });

  it('shows the face it will save when the way the age is given changes', async () => {
    await openNew();
    const face = () => (screen.getByTestId('face-preview').props.accessibilityValue as { text: string }).text;
    await type('Name', 'Aarav');
    await typeAll('Age', '7');
    await press(words.ageMode.birth);
    await typeAll('Year', '1950');
    expect(face()).toMatch(new RegExp(`^Face ${defaultFace(75) + 1}:`));

    await press(words.ageMode.years);
    expect(face()).toMatch(new RegExp(`^Face ${defaultFace(7) + 1}:`));
    expect(section('age').getByText(words.birthLeftOut)).toBeOnTheScreen();
    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await onlyMember()).toMatchObject({ age: 7, bornOn: null, face: defaultFace(7) });
  });

  it('knows a relation typed in Hindi as the one on the chip', async () => {
    const hindi = memberCopy('Hindi');
    await renderScreens({ ...routes, _layout: layoutIn('Hindi') }, '/member/edit');
    await screen.findByText(hindi.step(1));
    await type(hindi.name, 'Savitri');
    await type(hindi.age, '80');
    await type(hindi.relation, 'दादी');
    expect(section('relation').getByRole('button', { name: 'दादी' })).toBeSelected();
    await press(hindi.save);
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await onlyMember()).toMatchObject({ relation: 'Dadi', gender: 'Female', face: defaultFace(80, 'Female') });
  });

  it('does not move the relation box while "Me" is typed in it', async () => {
    await openNew();
    await type('Relation to you', 'Me');
    expect(screen.getByTestId('field-memory')).toBeOnTheScreen();
    await fireEvent(screen.getByLabelText('Relation to you'), 'blur');
    expect(screen.queryByTestId('field-memory')).toBeNull();
    expect(screen.getByLabelText('Relation to you')).toHaveDisplayValue('Me');
  });

  it('never asks you whether you have died', async () => {
    await openNew();
    expect(screen.getByTestId('field-memory')).toBeOnTheScreen();
    await press('Me');
    expect(screen.queryByTestId('field-memory')).toBeNull();
  });

  it('takes a baby’s months, or a birth date of which the year is enough', async () => {
    await openNew();
    await type('Name', 'Munni');
    await press(words.ageMode.months);
    await press('Save');
    expect(await section('age').findByText('Please enter months between 0 and 23')).toBeOnTheScreen();

    await type('Age', '4');
    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await onlyMember()).toMatchObject({ age: 0, ageMonths: 4, kind: 'Child', bornOn: null });

    await act(async () => router.push('/member/edit'));
    await screen.findByText(STEP_ONE);
    await type('Name', 'Mohan');
    await press(words.ageMode.birth);
    await type('Day', '९');
    await type('Year', '1961');
    await press('Save');
    expect(await section('age').findByText('Please check the date of birth')).toBeOnTheScreen();
    await type('Day', '');
    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect((await listMembers(db)).find((m) => m.name === 'Mohan')).toMatchObject({ bornOn: '1961', kind: 'Adult' });
  });

  it('keeps someone who has died in our memory, and does not need their age', async () => {
    await openNew();
    await type('Name', 'Savitri');
    await press('In our memory');
    expect(screen.getByLabelText(words.livedTo)).toBeOnTheScreen();
    expect(screen.queryByTestId('field-kind')).toBeNull();
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await onlyMember()).toMatchObject({ name: 'Savitri', passedAway: true, ageNotedOn: null });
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

  it('says beside Save that something is missing', async () => {
    await openNew();
    await press('Save');
    expect(await screen.findByText(form.fixAbove)).toBeOnTheScreen();
    await fillBasics();
    expect(screen.queryByText(form.fixAbove)).toBeNull();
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
  it('saves a valid member with empty lists, goes back to Family and says who was added', async () => {
    await openNew();
    await fillBasics('Papa', '62');

    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await screen.findByText('Papa added')).toBeOnTheScreen();

    const saved = await onlyMember();
    expect(saved).toMatchObject({
      name: 'Papa',
      age: 62,
      gender: 'Unspecified',
      kind: 'Adult',
      face: defaultFace(62),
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

    expect(await screen.findByText("Couldn't save that. Please try again.")).toBeOnTheScreen();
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

    await press('More details');
    await type('Height (cm)', '170');
    await type('Weight (kg)', '72.5');
    await fireEvent.press(section('bloodGroup').getByRole('button', { name: 'O+' }));
    await fireEvent.press(section('conditions').getByRole('button', { name: 'Diabetes' }));
    await type('Health conditions', 'Arthritis');
    await fireEvent.press(section('conditions').getByRole('button', { name: 'Add' }));
    await fireEvent.press(section('allergies').getByRole('button', { name: 'Penicillin' }));
    await type('Medicines they take', 'Metformin');
    await fireEvent.press(section('medicines').getByRole('button', { name: 'Add' }));
    await type('Vaccination notes', 'Flu shot in 2025.\nTetanus booster due.');
    await fireEvent.press(section('familyFlags').getByRole('button', { name: 'Thyroid' }));
    await fireEvent.press(section('familyFlags').getByRole('button', { name: 'High BP' }));
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await screen.findByText('Papa added')).toBeOnTheScreen();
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

  it('keeps an allergy, a condition and a medicine typed but not added', async () => {
    await openNew();
    await goToHealth();
    await type('Allergies', 'Penicillin tablets');
    await type('Health conditions', ' Knee  pain ');
    await type('Medicines they take', 'Medicine A');
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await onlyMember()).toMatchObject({ allergies: ['Penicillin tablets'], conditions: ['Knee pain'], medicines: ['Medicine A'] });
  });

  it('suggests the common conditions and allergies, and nothing for medicines', async () => {
    await openNew();
    await goToHealth();

    for (const name of ['Diabetes', 'High BP', 'Thyroid', 'Asthma', 'Heart disease', 'Fatty liver']) {
      expect(section('conditions').getByRole('button', { name })).toBeOnTheScreen();
    }
    for (const name of ['Penicillin', 'Sulfa', 'Peanuts', 'Dust', 'Lactose']) {
      expect(section('allergies').getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(section('medicines').getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual(['Add']);
  });

  it('offers the eight blood groups, and not knowing until one is picked', async () => {
    await openNew();
    await goToHealth();
    const groups = section('bloodGroup');

    for (const name of ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−']) {
      expect(groups.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(groups.getByRole('button', { name: words.dontKnow })).toBeSelected();

    await fireEvent.press(groups.getByRole('button', { name: 'AB−' }));
    expect(groups.getByRole('button', { name: 'AB−' })).toBeSelected();
    expect(groups.getByRole('button', { name: words.dontKnow })).not.toBeSelected();

    await fireEvent.press(groups.getByRole('button', { name: words.dontKnow }));
    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect('bloodGroup' in (await onlyMember())).toBe(false);
  });

  it('asks about the family only for adults', async () => {
    await openNew();
    await goToHealth('Papa', '62');
    expect(screen.getByTestId('field-familyFlags')).toBeOnTheScreen();
    for (const flag of ['Diabetes', 'High BP', 'Heart disease', 'Thyroid', 'Cancer', 'Mental health condition']) {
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
    await press(words.toChild);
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

    await press('More details');
    await type('Height (cm)', '.');
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect('heightCm' in (await onlyMember())).toBe(false);
  });
});

describe('Parents and partners', () => {
  beforeEach(seedFamily);

  it('offers the others with their faces, the likely ones first', async () => {
    await openNew();
    await type('Age', '30');
    await fireEvent(screen.getByLabelText('Age'), 'blur');
    const sheet = await openPeople(words.addParent);

    expect(boxes(sheet)).toEqual(['Grandma', 'Papa', 'Mummy', 'Aarav']);
    expect(sheet.getByText(words.likely)).toBeOnTheScreen();
    expect(sheet.getByText(words.everyoneElse)).toBeOnTheScreen();
    expect(sheet.queryByLabelText(words.search)).toBeNull(); // four people need no search
  });

  it('links two parents by birth and a step parent, and saves which is which', async () => {
    await openNew();
    await fillBasics('Baby', '1');
    const sheet = await openPeople(words.addParent);
    await fireEvent.press(sheet.getByRole('checkbox', { name: /^Papa/ }));
    await fireEvent.press(sheet.getByRole('checkbox', { name: /^Mummy/ }));
    expect(sheet.getByRole('checkbox', { name: /^Papa/ })).toBeChecked();

    // Two by birth is the most, so the next can only be a step parent.
    expect(sheet.getByRole('button', { name: words.birth })).toBeDisabled();
    await fireEvent.press(sheet.getByRole('checkbox', { name: /^Grandma/ }));
    await press(words.done);
    expect(screen.getAllByTestId('picked-person')).toHaveLength(3);
    expect(screen.getAllByTestId('picked-person').map((row) => within(row).queryByText(words.birth) !== null)).toEqual([false, true, true]);
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect((await listMembers(db)).find((m) => m.name === 'Baby')).toMatchObject({
      parentIds: ['papa', 'mummy', 'grandma'],
      parentKinds: { papa: 'birth', mummy: 'birth', grandma: 'step' },
    });
  });

  it('asks, without stopping anybody, when a parent and that parent’s own parent are both picked', async () => {
    await openNew();
    const sheet = await openPeople(words.addParent);
    await fireEvent.press(sheet.getByRole('checkbox', { name: /^Papa/ }));
    await fireEvent.press(sheet.getByRole('checkbox', { name: /^Grandma/ }));
    await press(words.done);
    expect(screen.getByText(words.elderToo('Grandma', 'Papa'))).toBeOnTheScreen();
    await press(words.take('Grandma'));
    expect(screen.queryByText(words.elderToo('Grandma', 'Papa'))).toBeNull();
  });

  it('records a couple with no children', async () => {
    await openNew();
    await fillBasics('Asha', '50');
    const sheet = await openPeople(words.addPartner);
    await fireEvent.press(sheet.getByRole('checkbox', { name: /^Papa/ }));
    await press(words.done);
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect((await listMembers(db)).find((m) => m.name === 'Asha')?.partnerIds).toEqual(['papa']);
    expect((await getMember(db, 'papa'))?.partnerIds).toHaveLength(1);
  });

  it('keeps a partner in view when the age turns out to be a child’s, to be taken off', async () => {
    await openNew();
    await type('Name', 'Asha');
    const sheet = await openPeople(words.addPartner);
    await fireEvent.press(sheet.getByRole('checkbox', { name: /^Papa/ }));
    await press(words.done);
    await typeAll('Age', '9');
    expect(section('kind').getByText('Child')).toBeOnTheScreen();
    expect(within(screen.getByTestId('picked-person')).getByText('Papa')).toBeOnTheScreen();

    await press(words.take('Papa'));
    expect(screen.queryByTestId('field-partners')).toBeNull();
    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect((await listMembers(db)).find((m) => m.name === 'Asha')?.partnerIds).toEqual([]);
  });

  it('leaves out the person themself and anyone whose link would make a loop', async () => {
    await openEdit('grandma');
    // Papa is Grandma's child and Aarav her grandchild: neither can be her parent.
    expect(boxes(await openPeople(words.addParent))).toEqual(['Mummy']);
  });

  it('can be searched once there are many', async () => {
    for (let i = 1; i <= 6; i++) await saveMember(db, member({ id: `m${i}`, name: `Person ${i}`, age: 30 + i }));
    await openNew();
    const sheet = await openPeople(words.addParent);
    await fireEvent.changeText(sheet.getByLabelText(words.search), 'person 4');
    expect(boxes(sheet)).toEqual(['Person 4']);
    await fireEvent.changeText(sheet.getByLabelText(words.search), 'zzz');
    expect(sheet.getByText(words.nobodyFound)).toBeOnTheScreen();
  });

  it('says truthfully why there is nobody to pick', async () => {
    await saveMember(db, member({ id: 'mummy', name: 'Mummy', age: 52, parentIds: ['grandma'] }));
    await openEdit('grandma');
    expect(section('parents').getByText(words.nobodyFits)).toBeOnTheScreen();
  });

  it('says so when nobody else is in the app yet', async () => {
    for (const m of await listMembers(db)) await db.run('DELETE FROM members WHERE id = ?', [m.id]);
    await openNew();
    expect(section('parents').getByText(words.nobodyYet)).toBeOnTheScreen();
  });
});

describe('Adding somebody beside another, from the tree', () => {
  beforeEach(async () => {
    await saveMember(db, member({ id: 'papa', name: 'Rajesh', age: 60, relation: 'Papa' }));
    await saveMember(db, member({ id: 'mummy', name: 'Meena', age: 58, relation: 'Mummy', partnerIds: ['papa'] }));
    await saveMember(db, member({ id: 'me', name: 'Asha', age: 30, relation: 'Self', parentIds: ['papa', 'mummy'] }));
  });
  const named = async (name: string) => (await listMembers(db)).find((m) => m.name === name) as Member;
  const saveNew = async (name: string, age: string) => {
    await fillBasics(name, age);
    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    return named(name);
  };

  it('a child is of them and their only partner, with the relation filled in from the gender', async () => {
    await openNew('?relativeOf=papa&link=child');
    expect(screen.getByText('Child of Rajesh and Meena')).toBeOnTheScreen();
    await press('Male');
    expect(screen.getByLabelText('Relation to you')).toHaveDisplayValue('Brother');
    expect(await saveNew('Aarav', '24')).toMatchObject({ parentIds: ['papa', 'mummy'], relation: 'Brother', gender: 'Male' });
  });

  it('a brother or sister has the same parents', async () => {
    await openNew('?relativeOf=me&link=sibling');
    expect(screen.getByText('Brother or sister of Asha')).toBeOnTheScreen();
    expect((await saveNew('Aarav', '24')).parentIds).toEqual(['papa', 'mummy']);
  });

  it('a partner is joined to them', async () => {
    await openNew('?relativeOf=me&link=partner');
    expect((await saveNew('Kabir', '31')).partnerIds).toEqual(['me']);
  });

  it('a parent is joined to the child once they are saved, and saving again after a failure makes no second person', async () => {
    await openNew('?relativeOf=papa&link=parent');
    expect(screen.getByText('Parent of Rajesh')).toBeOnTheScreen();
    // Rajesh and his daughter cannot be the parents of his own mother.
    expect(boxes(await openPeople(words.addParent))).toEqual(['Meena']);
    await press(words.done);
    await fireEvent.press(section('relation').getAllByRole('button')[0]);
    expect(section('relation').getByRole('button', { name: 'Dadi' })).toBeSelected();

    const run = db.run.bind(db);
    const failing = jest.spyOn(db, 'run').mockImplementation((sql, args) => (/ON CONFLICT\(child_id/.test(sql) ? Promise.reject(new Error('busy')) : run(sql, args)));
    await fillBasics('Savitri', '84');
    await press('Save');
    expect(await screen.findByText(words.saveFailed)).toBeOnTheScreen();
    failing.mockRestore();
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    const savitri = await named('Savitri');
    expect(await listMembers(db)).toHaveLength(4);
    expect(savitri).toMatchObject({ relation: 'Dadi', gender: 'Female' });
    expect(await getMember(db, 'papa')).toMatchObject({ parentIds: [savitri.id], parentKinds: { [savitri.id]: 'birth' } });
  });

  it('a new parent whose link could not be made is not in the family when the form is left', async () => {
    await openNew('?relativeOf=papa&link=parent');
    await fillBasics('Savitri', '84');
    const run = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation((sql, args) => (/ON CONFLICT\(child_id/.test(sql) ? Promise.reject(new Error('busy')) : run(sql, args)));
    await press('Save');
    expect(await screen.findByText(words.saveFailed)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('form-close'));
    await press(form.leave);

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await named('Savitri')).toBeUndefined();
  });

  it('a third parent can only be a step or adoptive one', async () => {
    await openNew('?relativeOf=me&link=parent');
    const how = section('asParent');
    expect(how.getByRole('button', { name: words.birth })).toBeDisabled();
    expect(how.getByRole('button', { name: words.stepKind })).toBeSelected();
    const anil = await saveNew('Anil', '61');
    expect((await getMember(db, 'me'))?.parentKinds[anil.id]).toBe('step');
  });
});

describe('Leaving the form', () => {
  it('asks first once something was typed, from Close and from the phone’s Back', async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    await openNew();
    await type('Name', 'Papa');

    const goBack = listen.mock.calls[listen.mock.calls.length - 1][1] as () => boolean;
    await act(async () => expect(goBack()).toBe(true));
    expect(await screen.findByText(form.leaveTitle)).toBeOnTheScreen();
    await press(form.keepEditing);
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Papa');

    await fireEvent.press(screen.getByTestId('form-close'));
    await press(form.leave);
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await listMembers(db)).toEqual([]);
  });

  it('waits for a save that is under way, from Close and from the phone’s Back', async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    await openNew();
    await fillBasics();
    let finish = () => {};
    const tx = db.tx.bind(db);
    jest.spyOn(db, 'tx').mockImplementationOnce(async (work) => {
      await new Promise<void>((done) => (finish = done));
      await tx(work);
    });
    await press('Save');
    const goBack = listen.mock.calls[listen.mock.calls.length - 1][1] as () => boolean;
    await act(async () => expect(goBack()).toBe(true));
    await fireEvent.press(screen.getByTestId('form-close'));
    expect(screen.queryByText(form.leaveTitle)).toBeNull();
    expect(screen).toHavePathname('/member/edit');

    await act(async () => finish());
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await listMembers(db)).toHaveLength(1);
  });

  it('just closes when nothing was changed', async () => {
    await openNew();
    await fireEvent.press(screen.getByTestId('form-close'));
    await waitFor(() => expect(screen).toHavePathname('/family'));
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

  it('turns a saved child into an adult when the age is corrected past 18, and saves that', async () => {
    await saveMember(db, member({ id: 'aarav', name: 'Aarav', age: 12, kind: 'Child' }));
    await openEdit('aarav');
    expect(section('kind').getByText('Child')).toBeOnTheScreen();

    await typeAll('Age', '45');
    expect(section('kind').getByText('Adult')).toBeOnTheScreen();
    await press('Save');
    await screen.findByText('Saved');

    expect(await getMember(db, 'aarav')).toMatchObject({ age: 45, kind: 'Adult' });
  });

  it('takes an age typed for someone who died at an age not known, 75 too', async () => {
    await saveMember(db, member({ id: 'dadi', name: 'Savitri', age: 75, passedAway: true, ageNotedOn: null }));
    await openEdit('dadi');
    expect(screen.getByLabelText(words.livedTo)).toHaveDisplayValue('');
    await type(words.livedTo, '75');
    await press('Save');
    await screen.findByText('Saved');
    const dadi = (await getMember(db, 'dadi')) as Member;
    expect(dadi.age).toBe(75);
    expect(dadi.ageNotedOn).not.toBeNull();
  });

  it('keeps a birth date when only the way of giving the age is changed, and says so before it goes', async () => {
    const bornOn = `${new Date().getFullYear() - 60}-01-01`;
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 60, bornOn }));
    await openEdit('papa');
    await press(words.ageMode.years);
    expect(screen.queryByText(words.birthLeftOut)).toBeNull();
    await press('Save');
    await screen.findByText('Saved');
    expect(await getMember(db, 'papa')).toMatchObject({ age: 60, bornOn });

    await act(async () => router.push('/member/edit?id=papa'));
    await screen.findByText(STEP_ONE);
    await press(words.ageMode.years);
    await typeAll('Age', '58');
    expect(screen.getByText(words.birthLeftOut)).toBeOnTheScreen();
    await press('Save');
    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await getMember(db, 'papa')).toMatchObject({ age: 58, bornOn: null });
  });

  it('fills the form with what is saved', async () => {
    await openEdit('papa');

    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Papa');
    expect(screen.getByLabelText('Age')).toHaveDisplayValue('62');
    expect(screen.getByRole('button', { name: 'Male' })).toBeSelected();
    expect(screen.getByRole('header', { name: 'Edit Papa' })).toBeOnTheScreen();
    expect(screen.queryByText('A little about your loved one')).toBeNull();
    expect(screen.getByLabelText('Relation to you')).toHaveDisplayValue('Papa');
    expect(screen.getByTestId('face-preview').props.accessibilityValue).toEqual({ text: expect.stringMatching(/^Face 3:/) });
    expect(screen.getAllByTestId('picked-person')).toHaveLength(1);
    expect(section('parents').getByText('Grandma')).toBeOnTheScreen();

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
  });

  it('saves the changes, keeps the id and the day it was made, and says "Saved"', async () => {
    await openNew('?id=papa');

    await type('Name', 'Papaji');
    await type('Age', '63');
    await press(words.changeFace);
    await press(/^Face 9:/);
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await screen.findByText('Saved')).toBeOnTheScreen();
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
    await press(words.take('Grandma'));
    const sheet = await openPeople(words.addParent);
    await fireEvent.press(sheet.getByRole('checkbox', { name: /^Mummy/ }));
    await press(words.done);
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
    expect(section('parents').queryByText('Papa')).not.toBeOnTheScreen();
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect((await getMember(db, 'grandma'))?.parentIds).toEqual([]);
  });

  it('opens on the health part when that is what was asked for', async () => {
    await renderScreens(routes, '/member/edit?id=papa&step=health');
    expect(await screen.findByText(STEP_TWO)).toBeOnTheScreen();
    expect(screen.getByLabelText('Allergies')).toBeOnTheScreen();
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

  it('goes to the Family screen from that Back button when there is nothing behind', async () => {
    await renderScreens(routes, '/member/edit?id=ghost');

    await fireEvent.press(await screen.findByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });
});

describe('No limit on the family', () => {
  it('opens the form for a new member, however many there are already', async () => {
    for (let i = 1; i <= 8; i++) await saveMember(db, member({ id: `m${i}`, name: `Person ${i}`, age: 30 + i }));

    await renderScreens(routes, '/member/edit');

    expect(await screen.findByText(STEP_ONE)).toBeOnTheScreen();
  });
});

describe('When the form cannot open', () => {
  it('says so, rather than showing a blank form, and tries again on request', async () => {
    const failing = jest.spyOn(db, 'all').mockRejectedValue(new Error('locked'));
    await renderScreens(routes, '/member/edit');

    expect(await screen.findByText(personCopy('English').failed)).toBeOnTheScreen();
    expect(screen.queryByText(STEP_ONE)).not.toBeOnTheScreen();

    failing.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(STEP_ONE)).toBeOnTheScreen();
  });

  it('shows nothing of the form while the family is still being read', async () => {
    jest.spyOn(db, 'all').mockReturnValue(new Promise(() => undefined));
    await renderScreens(routes, '/member/edit');

    expect(screen.queryByText(STEP_ONE)).not.toBeOnTheScreen();
    expect(screen.queryByText(personCopy('English').missing)).not.toBeOnTheScreen();
    expect(screen.queryByText(personCopy('English').failed)).not.toBeOnTheScreen();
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
    await press('More details');
    await keyboard.layout(aware(), 800);

    await keyboard.show(300, 800);

    expect(height()).toBe(500);
    expect(within(aware()).getByLabelText('Vaccination notes')).toBeOnTheScreen();
    expect(within(aware()).getByRole('button', { name: 'Save' })).toBeOnTheScreen();
  });
});

describe('For every reader', () => {
  const window = Dimensions.get('window');
  afterEach(async () => act(async () => Dimensions.set({ window })));

  it('has no English left in it in Hindi, but for names', async () => {
    await saveMember(db, member({ id: 'papa', name: 'Papa', age: 60, relation: 'Papa' }));
    await renderScreens({ ...routes, _layout: layoutIn('Hindi') }, '/member/edit?relativeOf=papa&link=child');
    const hindi = memberCopy('Hindi');
    await fireEvent.press(await screen.findByRole('button', { name: hindi.moreRelations }));
    await fireEvent.press(screen.getByRole('button', { name: hindi.more, includeHiddenElements: true }));

    const said: string[] = [];
    const walk = (node: unknown) => {
      if (typeof node === 'string') said.push(node);
      else if (Array.isArray(node)) node.forEach(walk);
      else if (node !== null && typeof node === 'object') walk((node as { children?: unknown }).children);
    };
    walk(screen.toJSON());
    expect(said.length).toBeGreaterThan(80);
    // Blood groups are written the same in every language.
    expect(said.filter((text) => /[A-Za-z]/.test(text) && !/^(A|B|AB|O)[+−]$/.test(text) && !text.includes('Papa'))).toEqual([]);
  });

  it('shows the relation in the box in the app’s language, and keeps exactly what is typed over it', async () => {
    await saveMember(db, member({ id: 'me', name: 'Asha', age: 30, relation: 'Self' }));
    await renderScreens({ ...routes, _layout: layoutIn('Hindi') }, '/member/edit?id=me');
    const hindi = memberCopy('Hindi');
    const box = await screen.findByLabelText(hindi.relation);
    expect(box).toHaveDisplayValue('मैं');

    await fireEvent.press(section('relation').getByRole('button', { name: 'पापा' }));
    expect(box).toHaveDisplayValue('पापा');
    // "Papa" on the way to "Papaji" is not turned into Devanagari under anybody's fingers.
    await fireEvent.changeText(box, 'Papa');
    expect(box).toHaveDisplayValue('Papa');
    await fireEvent.changeText(box, 'Papaji');
    await fireEvent.press(screen.getByRole('button', { name: hindi.save }));
    await waitFor(async () => expect((await getMember(db, 'me'))?.relation).toBe('Papaji'));
  });

  it('stacks what stood side by side on a narrow phone with large text', async () => {
    Dimensions.set({ window: { ...window, width: 320, fontScale: Math.fround(1.3) } });
    await openNew();
    await press(words.ageMode.birth);
    const year = screen.getByLabelText('Year');
    expect(year).toBeOnTheScreen();
    expect(screen.queryByTestId('screen-backdrop', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
  });
});

describe('Edit a member: links already saved', () => {
  it('keeps a marriage between an uncle and a niece that the parents, added later, have shown up', async () => {
    db = await freshDb();
    const saveAll = async (...people: Member[]) => {
      for (const one of people) await saveMember(db, one);
    };
    await saveAll(
      member({ id: 'nani', name: 'Nani', age: 80 }),
      member({ id: 'mama', name: 'Mama', age: 40, parentIds: ['nani'], parentKinds: { nani: 'birth' } }),
      member({ id: 'mum', name: 'Mum', age: 55, parentIds: ['nani'], parentKinds: { nani: 'birth' } }),
      member({ id: 'bride', name: 'Bride', age: 30, parentIds: ['mum'], parentKinds: { mum: 'birth' } }),
    );
    await saveMember(db, { ...(await getMember(db, 'mama'))!, partnerIds: ['bride'] });

    await openEdit('mama');
    expect(within(screen.getByTestId('field-partners')).getByText('Bride')).toBeTruthy();
    await type('Name', 'Mama ji');
    await press(words.save);
    await waitFor(() => expect(screen.queryByText(STEP_ONE)).toBeNull());
    expect((await getMember(db, 'mama'))?.partnerIds).toEqual(['bride']);
  });
});
