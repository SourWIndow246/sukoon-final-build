// The rules behind the add / edit member form: what is a valid name and age, what a half-filled
// form turns into when saved, and who can be picked as a parent.

import {
  ALLERGY_SUGGESTIONS,
  BLOOD_GROUPS,
  CONDITION_SUGGESTIONS,
  FAMILY_FLAGS,
  GENDERS,
  QUICK_RELATIONS,
  defaultKind,
  digitsOnly,
  kindFor,
  parentChoices,
  partnerChoices,
  textsOf,
  toMember,
  toNumber,
  validateBasics,
  withNumbers,
} from '../../src/domain/memberForm';
import { ageIsKnown } from '../../src/domain/age';
import { member } from '../db/fixtures';

// The native module behind randomUUID does not exist under Jest.
jest.mock('expo-crypto', () => ({ randomUUID: () => 'from-expo-crypto' }));

// Where a new member's id and time come from; fixed so a test can predict them.
const deps = { newId: () => 'new-id', now: () => '2026-10-29T09:30:00.000Z' };

describe('suggestion lists', () => {
  it('offers the common conditions, allergies and family flags', () => {
    expect(CONDITION_SUGGESTIONS).toEqual(['Diabetes', 'High BP', 'Thyroid', 'Asthma', 'Heart disease', 'Fatty liver']);
    expect(ALLERGY_SUGGESTIONS).toEqual(['Penicillin', 'Sulfa', 'Peanuts', 'Dust', 'Lactose']);
    expect(FAMILY_FLAGS).toEqual([
      'diabetes',
      'hypertension',
      'heart disease',
      'thyroid',
      'cancer',
      'mental health',
    ]);
  });

  it('offers the eight blood groups and the quick relations', () => {
    expect(BLOOD_GROUPS).toEqual(['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−']);
    expect(QUICK_RELATIONS).toEqual([
      'Papa',
      'Mummy',
      'Dadi',
      'Dada',
      'Nani',
      'Nana',
      'Brother',
      'Sister',
      'Son',
      'Daughter',
      'Husband',
      'Wife',
      'Self',
    ]);
  });
});

describe('validateBasics', () => {
  it('accepts a name and an age', () => {
    expect(validateBasics({ name: 'Papa', age: 62 })).toEqual({});
  });

  it('asks for a name when it is empty, missing or only spaces', () => {
    expect(validateBasics({ name: '', age: 62 })).toEqual({ name: 'Please enter a name' });
    expect(validateBasics({ age: 62 })).toEqual({ name: 'Please enter a name' });
    expect(validateBasics({ name: '   ', age: 62 })).toEqual({ name: 'Please enter a name' });
  });

  it('allows a name of 40 characters and no more', () => {
    expect(validateBasics({ name: 'N'.repeat(40), age: 62 })).toEqual({});
    expect(validateBasics({ name: 'N'.repeat(41), age: 62 })).toEqual({
      name: 'Please use 40 letters or fewer',
    });
  });

  it('does not count the spaces around a name', () => {
    expect(validateBasics({ name: `  ${'N'.repeat(40)}  `, age: 62 })).toEqual({});
  });

  it('asks for an age between 0 and 120', () => {
    const message = 'Please enter an age between 0 and 120';
    expect(validateBasics({ name: 'Papa', age: 150 })).toEqual({ age: message });
    expect(validateBasics({ name: 'Papa', age: 121 })).toEqual({ age: message });
    expect(validateBasics({ name: 'Papa', age: -1 })).toEqual({ age: message });
  });

  it('takes the edges of the range, and a newborn', () => {
    expect(validateBasics({ name: 'Baby', age: 0 })).toEqual({});
    expect(validateBasics({ name: 'Dadi', age: 120 })).toEqual({});
  });

  it('asks for a whole number, and for an age at all', () => {
    const message = 'Please enter an age between 0 and 120';
    expect(validateBasics({ name: 'Papa', age: 62.5 })).toEqual({ age: message });
    expect(validateBasics({ name: 'Papa', age: Number.NaN })).toEqual({ age: message });
    expect(validateBasics({ name: 'Papa' })).toEqual({ age: message });
  });

  it('reports the name and the age together', () => {
    expect(validateBasics({})).toEqual({
      name: 'Please enter a name',
      age: 'Please enter an age between 0 and 120',
    });
  });
});

describe('numbers typed as text', () => {
  it('reads text as a number, or as nothing when it is blank or not a number', () => {
    expect(toNumber('62')).toBe(62);
    expect(toNumber(' 62.5 ')).toBe(62.5);
    expect(toNumber('')).toBeUndefined();
    expect(toNumber('  ')).toBeUndefined();
    expect(toNumber('.')).toBeUndefined();
    expect(toNumber('abc')).toBeUndefined();
  });

  it('keeps only digits for an age', () => {
    expect(digitsOnly('6a2.5-')).toBe('625');
  });

  it('keeps digits and one decimal point for a height or weight', () => {
    expect(digitsOnly('62.5', true)).toBe('62.5');
    expect(digitsOnly('6.2.5', true)).toBe('6.25');
    expect(digitsOnly('6a2,5', true)).toBe('625');
  });

  it('puts the typed numbers into the form, and back', () => {
    const form = withNumbers({ name: 'Papa' }, { age: '62', height: '170', weight: '' });
    expect(form).toEqual({ name: 'Papa', age: 62, heightCm: 170 });
    expect('weightKg' in form).toBe(false);

    expect(textsOf(member({ id: 'p', age: 62, heightCm: 170.5 }))).toEqual({
      age: '62',
      height: '170.5',
      weight: '',
    });
    expect(textsOf(undefined)).toEqual({ age: '', height: '', weight: '' });
  });
});

describe('defaultKind', () => {
  it('is a child under 18 and an adult from 18', () => {
    expect(defaultKind(0)).toBe('Child');
    expect(defaultKind(17)).toBe('Child');
    expect(defaultKind(18)).toBe('Adult');
    expect(defaultKind(62)).toBe('Adult');
  });

  it('is an adult while there is no age yet', () => {
    expect(defaultKind(undefined)).toBe('Adult');
  });
});

describe('toMember', () => {
  it('turns step 1 alone into a valid member with empty lists', () => {
    expect(toMember({ name: 'Papa', age: 62 }, undefined, deps)).toEqual({
      id: 'new-id',
      name: 'Papa',
      age: 62,
      gender: 'Unspecified', // no chip tapped: never guessed as Other
      kind: 'Adult',
      face: 0,
      relation: '',
      conditions: [],
      allergies: [],
      medicines: [],
      vaccines: '',
      familyFlags: [],
      parentIds: [],
      parentKinds: {},
      partnerIds: [],
      bornOn: null,
      ageNotedOn: '2026-10-29',
      passedAway: false,
      createdAt: '2026-10-29T09:30:00.000Z',
    });
  });

  it('leaves out height, weight and blood group that were never filled in', () => {
    const saved = toMember({ name: 'Papa', age: 62 }, undefined, deps);
    expect('heightCm' in saved).toBe(false);
    expect('weightKg' in saved).toBe(false);
    expect('bloodGroup' in saved).toBe(false);
  });

  it('makes a child of someone under 18 unless a kind was picked', () => {
    expect(toMember({ name: 'Aarav', age: 7 }, undefined, deps).kind).toBe('Child');
    expect(toMember({ name: 'Aarav', age: 7, kind: 'Adult' }, undefined, deps).kind).toBe('Adult');
  });

  it('trims the name, the relation and the vaccination notes', () => {
    const saved = toMember(
      { name: '  Papa ', age: 62, relation: ' Papa ', vaccines: ' flu 2025 \n' },
      undefined,
      deps,
    );
    expect(saved.name).toBe('Papa');
    expect(saved.relation).toBe('Papa');
    expect(saved.vaccines).toBe('flu 2025');
  });

  it('keeps everything that was filled in', () => {
    const saved = toMember(
      {
        name: 'Papa',
        age: 62,
        gender: 'Male',
        face: 4,
        relation: 'Papa',
        heightCm: 170,
        weightKg: 72.5,
        bloodGroup: 'O+',
        conditions: ['Diabetes'],
        allergies: ['Dust'],
        medicines: ['Metformin'],
        familyFlags: ['thyroid'],
        parentIds: ['dada'],
      },
      undefined,
      deps,
    );
    expect(saved).toMatchObject({
      gender: 'Male',
      face: 4,
      relation: 'Papa',
      heightCm: 170,
      weightKg: 72.5,
      bloodGroup: 'O+',
      conditions: ['Diabetes'],
      allergies: ['Dust'],
      medicines: ['Metformin'],
      familyFlags: ['thyroid'],
      parentIds: ['dada'],
    });
  });

  it('drops a height or weight that is not a real measurement', () => {
    const saved = toMember({ name: 'Papa', age: 62, heightCm: 0, weightKg: Number.NaN }, undefined, deps);
    expect('heightCm' in saved).toBe(false);
    expect('weightKg' in saved).toBe(false);
  });

  it('keeps family flags for an adult and drops them for a child', () => {
    const flags = { familyFlags: ['diabetes', 'cancer'] };
    expect(toMember({ name: 'Papa', age: 62, ...flags }, undefined, deps).familyFlags).toEqual([
      'diabetes',
      'cancer',
    ]);
    expect(toMember({ name: 'Aarav', age: 7, ...flags }, undefined, deps).familyFlags).toEqual([]);
    expect(toMember({ name: 'Aarav', age: 30, kind: 'Child', ...flags }, undefined, deps).familyFlags).toEqual(
      [],
    );
  });

  it('links two parents by birth and two step parents at most, each with its kind', () => {
    const saved = toMember(
      { name: 'Aarav', age: 7, parentIds: ['a', 'x', 'b', 'c', 'y', 'z'], parentKinds: { a: 'birth', x: 'step', b: 'birth', c: 'birth', y: 'step', z: 'step', gone: 'step' } },
      undefined,
      deps,
    );
    expect(saved.parentIds).toEqual(['a', 'x', 'b', 'y']);
    expect(saved.parentKinds).toEqual({ a: 'birth', x: 'step', b: 'birth', y: 'step' });
  });

  it('links at most two parents, each once', () => {
    const saved = toMember({ name: 'Aarav', age: 7, parentIds: ['a', 'a', 'b', 'c'] }, undefined, deps);
    expect(saved.parentIds).toEqual(['a', 'b']);
  });

  it('keeps the id and the time the profile was made when editing', () => {
    const existing = member({ id: 'papa', name: 'Papa', age: 62, createdAt: '2026-01-01T00:00:00.000Z' });
    const saved = toMember({ name: 'Papaji', age: 63 }, existing, deps);
    expect(saved.id).toBe('papa');
    expect(saved.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(saved.name).toBe('Papaji');
    expect(saved.age).toBe(63);
  });

  // A form that does not show these must not wipe them: a step parent would turn into a parent by
  // birth, and a couple would come apart, when only a name was changed.
  it('keeps the couple, the kinds of parent, the birth date and "in our memory" when the form says nothing about them', () => {
    const existing = member({
      id: 'papa',
      age: 40,
      parentIds: ['ravi'],
      parentKinds: { ravi: 'step' },
      partnerIds: ['mummy'],
      passedAway: true,
      ageNotedOn: '2026-01-01',
    });
    const saved = toMember({ name: 'Papa', age: 40, parentIds: ['ravi'] }, existing, deps);
    expect(saved).toMatchObject({ parentKinds: { ravi: 'step' }, partnerIds: ['mummy'], passedAway: true, ageNotedOn: '2026-01-01' });
    expect(toMember({ name: 'Papa', age: 40, partnerIds: [], passedAway: false }, existing, deps)).toMatchObject({ partnerIds: [], passedAway: false });
  });

  it('does not copy any health details from the old profile', () => {
    const existing = member({ id: 'papa', conditions: ['Diabetes'], bloodGroup: 'O+', heightCm: 170 });
    const saved = toMember({ name: 'Papa', age: 62 }, existing, deps);
    expect(saved.conditions).toEqual([]);
    expect('bloodGroup' in saved).toBe(false);
    expect('heightCm' in saved).toBe(false);
  });

  it('refuses a form that does not pass validateBasics', () => {
    expect(() => toMember({ name: '', age: 62 }, undefined, deps)).toThrow('Please enter a name');
    expect(() => toMember({ name: 'Papa', age: 150 }, undefined, deps)).toThrow(
      'Please enter an age between 0 and 120',
    );
  });

  // Many families do not know how old a great-grandparent was. Nothing is made up for them.
  it('does not ask how old someone who has died was, and notes that it is not known', () => {
    expect(validateBasics({ name: 'Savitri', passedAway: true })).toEqual({});
    expect(validateBasics({ name: 'Savitri', passedAway: true, age: 150 })).toHaveProperty('age');
    expect(validateBasics({ name: 'Savitri', passedAway: false })).toHaveProperty('age');

    const saved = toMember({ name: 'Savitri', passedAway: true, bornOn: '1931' }, undefined, deps);
    expect(saved).toMatchObject({ passedAway: true, bornOn: '1931', ageNotedOn: null, kind: 'Adult' });
    expect(ageIsKnown(saved)).toBe(false);
    expect(textsOf(saved).age).toBe('');
    // Its leaf is an elder's, not a baby's.
    expect(saved.age).toBeGreaterThanOrEqual(60);

    const known = toMember({ name: 'Savitri', passedAway: true, age: 88 }, saved, deps);
    expect(known).toMatchObject({ age: 88, ageNotedOn: '2026-10-29' });
    expect(ageIsKnown(known)).toBe(true);
    expect(ageIsKnown(toMember({ name: 'Savitri', passedAway: true }, known, deps))).toBe(false);
  });

  it.each([
    ['Adult', 75],
    ['Child', 10],
  ] as const)('takes an age typed for somebody who has died, even the one that stood in for not knowing (%s)', (kind, age) => {
    const unknown = toMember({ name: 'Savitri', passedAway: true, kind }, undefined, deps);
    expect(unknown).toMatchObject({ age, ageNotedOn: null });

    const known = toMember({ name: 'Savitri', passedAway: true, kind, age }, unknown, deps);

    expect(known).toMatchObject({ age, ageNotedOn: '2026-10-29' });
    expect(ageIsKnown(known)).toBe(true);
  });

  it('makes an id and a time itself when none are supplied', () => {
    const saved = toMember({ name: 'Papa', age: 62 });
    expect(saved.id).toBe('from-expo-crypto');
    expect(Number.isNaN(Date.parse(saved.createdAt))).toBe(false);
  });
});

describe('parentChoices', () => {
  const grandma = member({ id: 'grandma', name: 'Grandma', age: 80 });
  const papa = member({ id: 'papa', name: 'Papa', age: 55, parentIds: ['grandma'] });
  const aarav = member({ id: 'aarav', name: 'Aarav', age: 7, parentIds: ['papa'] });
  const mummy = member({ id: 'mummy', name: 'Mummy', age: 52 });
  const family = [grandma, papa, aarav, mummy];
  const idsOf = (list: { id: string }[]) => list.map((m) => m.id);

  it('offers everyone to a new member', () => {
    expect(idsOf(parentChoices(undefined, family))).toEqual(['grandma', 'papa', 'aarav', 'mummy']);
  });

  it('leaves out the member themself', () => {
    expect(idsOf(parentChoices('mummy', family))).not.toContain('mummy');
  });

  it('leaves out anyone who would make a loop: their children and grandchildren', () => {
    // Editing Grandma: Papa is her child and Aarav her grandchild, so neither can be her parent.
    expect(idsOf(parentChoices('grandma', family))).toEqual(['mummy']);
    // Editing Papa: Aarav is his child.
    expect(idsOf(parentChoices('papa', family))).toEqual(['grandma', 'mummy']);
  });

  it('still offers a grandparent and an unrelated adult to a child', () => {
    expect(idsOf(parentChoices('aarav', family))).toEqual(['grandma', 'papa', 'mummy']);
  });

  it('leaves out a husband or wife, saved or just picked in the form', () => {
    const couple = [grandma, { ...papa, partnerIds: ['mummy'] }, aarav, { ...mummy, partnerIds: ['papa'] }];
    expect(idsOf(parentChoices('papa', couple))).toEqual(['grandma']);
    expect(idsOf(parentChoices('papa', couple, []))).toEqual(['grandma', 'mummy']);
    expect(idsOf(parentChoices(undefined, family, ['mummy']))).toEqual(['grandma', 'papa', 'aarav']);
  });
});

// Final review M3: with no chip tapped the gender used to become "Other", which the doctor's PDF then
// printed for Papa. It is now "Unspecified", shown as a dash.
describe('toMember gender', () => {
  it('keeps the chip that was tapped', () => {
    expect(toMember({ name: 'Papa', age: 62, gender: 'Male' }, undefined, deps).gender).toBe('Male');
    expect(toMember({ name: 'Asha', age: 30, gender: 'Other' }, undefined, deps).gender).toBe('Other');
  });

  it('is Unspecified when no chip was tapped', () => {
    expect(toMember({ name: 'Papa', age: 62 }, undefined, deps).gender).toBe('Unspecified');
  });

  it('offers only Female, Male and Other as chips', () => {
    expect(GENDERS).toEqual(['Female', 'Male', 'Other']);
  });
});

describe('birth dates and months', () => {
  it('a birth date will do instead of an age, and gives the age', () => {
    expect(validateBasics({ name: 'Isha', bornOn: '2005-03-10' }, { now: new Date(2026, 9, 29) })).toEqual({});
    const saved = toMember({ name: 'Isha', bornOn: '2005-03-10' }, undefined, deps);
    expect(saved).toMatchObject({ age: 21, bornOn: '2005-03-10', kind: 'Adult' });
    expect(toMember({ name: 'Tara', bornOn: '2026-02' }, undefined, deps)).toMatchObject({ age: 0, ageMonths: 8, kind: 'Child' });
  });

  it('refuses a birth date that is not one, or has not come yet', () => {
    const now = new Date(2026, 9, 29);
    const message = 'Please check the date of birth';
    expect(validateBasics({ name: 'Isha', bornOn: '2026-11' }, { now })).toEqual({ bornOn: message });
    expect(validateBasics({ name: 'Isha', age: 3, bornOn: '12/3/2005' }, { now })).toEqual({ bornOn: message });
  });

  it('takes months for a baby', () => {
    expect(validateBasics({ name: 'Tara', ageMonths: 4 })).toEqual({});
    expect(toMember({ name: 'Tara', ageMonths: 4 }, undefined, deps)).toMatchObject({ age: 0, ageMonths: 4, ageNotedOn: '2026-10-29', kind: 'Child' });
    expect(toMember({ name: 'Tara', ageMonths: 14 }, undefined, deps)).toMatchObject({ age: 1, ageMonths: 14 });
  });

  it('refuses months that are not a whole number under 24', () => {
    const message = 'Please enter months between 0 and 23';
    expect(validateBasics({ name: 'Tara', ageMonths: 24 })).toEqual({ ageMonths: message });
    expect(validateBasics({ name: 'Tara', ageMonths: 1.5 })).toEqual({ ageMonths: message });
  });

  it('goes by an age typed by hand over the birth date or months from before', () => {
    const born = member({ id: 'k', age: 7, bornOn: '2019-03-01' });
    expect(toMember({ ...born, age: 9 }, born, deps)).toMatchObject({ age: 9, bornOn: null, ageNotedOn: '2026-10-29' });
    const baby = member({ id: 't', age: 0, ageMonths: 8 });
    const saved = toMember({ ...baby, age: 3 }, baby, deps);
    expect(saved.age).toBe(3);
    expect(saved).not.toHaveProperty('ageMonths');
  });

  it('goes by months typed by hand over the birth date from before', () => {
    const baby = member({ id: 't', age: 0, ageMonths: 6, bornOn: '2026-04', kind: 'Child' });
    expect(toMember({ ...baby, ageMonths: 5 }, baby, deps)).toMatchObject({ age: 0, ageMonths: 5, bornOn: null, ageNotedOn: '2026-10-29' });
    // Nothing typed, or a birth date corrected: the birth date is what counts.
    expect(toMember({ ...baby, name: 'Tara' }, baby, deps)).toMatchObject({ ageMonths: 5, bornOn: '2026-04' });
    expect(toMember({ ...baby, bornOn: '2026-07-01' }, baby, deps)).toMatchObject({ ageMonths: 3, bornOn: '2026-07-01' });
  });

  it('notes a new day only when the age was changed', () => {
    const papa = member({ id: 'papa', age: 62, ageNotedOn: '2026-01-01' });
    expect(toMember({ ...papa, name: 'Papaji' }, papa, deps).ageNotedOn).toBe('2026-01-01');
    expect(toMember({ ...papa, age: 63 }, papa, deps).ageNotedOn).toBe('2026-10-29');
  });

  it('keeps the age someone lived to, whatever their birth date says', () => {
    const saved = toMember({ name: 'Savitri', age: 81, bornOn: '1930', passedAway: true }, undefined, deps);
    expect(saved).toMatchObject({ age: 81, bornOn: '1930', passedAway: true });
    expect(validateBasics({ name: 'Savitri', bornOn: '1930', passedAway: true })).toEqual({});
  });
});

describe('what is wrong, in the language chosen', () => {
  it('says it in Hindi and Hinglish too', () => {
    expect(validateBasics({}, { lang: 'Hindi' })).toEqual({ name: 'कृपया नाम लिखें', age: 'कृपया 0 से 120 के बीच की उम्र लिखें' });
    expect(validateBasics({}, { lang: 'Hinglish' })).toEqual({ name: 'Naam likhiye', age: '0 se 120 ke beech ki umar likhiye' });
  });
});

describe('kindFor', () => {
  const boy = member({ id: 'k', age: 12, kind: 'Child' });

  it('follows the age across 18 until a chip is tapped', () => {
    expect(kindFor({ ...boy, age: 45 }, boy, false)).toBe('Adult');
    expect(kindFor({ ...boy, age: 14 }, boy, false)).toBe('Child');
    expect(kindFor({ ...boy, age: 45 }, boy, true)).toBe('Child');
    const adult = member({ id: 'a', age: 45, kind: 'Adult' });
    expect(kindFor({ ...adult, age: 4 }, adult, false)).toBe('Child');
  });

  it('leaves a choice made against the age alone while the age stays on the same side', () => {
    const chosen = member({ id: 'c', age: 30, kind: 'Child' });
    expect(kindFor({ ...chosen, age: 31 }, chosen, false)).toBe('Child');
  });

  it('goes by the age for someone new, or an adult with none yet', () => {
    expect(kindFor({ age: 7 }, undefined, false)).toBe('Child');
    expect(kindFor({}, undefined, false)).toBe('Adult');
    expect(kindFor({ ageMonths: 5 }, undefined, false)).toBe('Child');
    expect(kindFor({ age: 7, kind: 'Adult' }, undefined, true)).toBe('Adult');
  });

  const now = new Date(2026, 9, 29);

  it('goes by the birth date of someone new', () => {
    expect(kindFor({ name: 'Aarav', bornOn: '2020-05' }, undefined, false, now)).toBe('Child');
    expect(kindFor({ name: 'Isha', bornOn: '2005-03-10' }, undefined, false, now)).toBe('Adult');
    // The day they turn 18, and the day before.
    expect(kindFor({ bornOn: '2008-10-29' }, undefined, false, now)).toBe('Adult');
    expect(kindFor({ bornOn: '2008-10-30' }, undefined, false, now)).toBe('Child');
  });

  it('follows a birth date corrected across 18, whether the age field is blank or still shows the old age', () => {
    const adult = member({ id: 'a', age: 45, kind: 'Adult' });
    expect(kindFor({ ...adult, bornOn: '2020-05' }, adult, false, now)).toBe('Child');
    expect(kindFor({ ...adult, age: undefined, bornOn: '2020-05' }, adult, false, now)).toBe('Child');
    expect(kindFor({ ...adult, bornOn: '2020-05' }, adult, true, now)).toBe('Adult');
    expect(kindFor({ ...boy, bornOn: '1981' }, boy, false, now)).toBe('Adult');
  });

  it('goes by an age typed over a saved birth date, as saving does', () => {
    const born = member({ id: 'b', age: 45, bornOn: '1981-01-01', kind: 'Adult' });
    expect(kindFor({ ...born, age: 7 }, born, false, now)).toBe('Child');
  });

  it('is not put off by a birth date that is half typed, or by one of someone who has died', () => {
    expect(kindFor({ bornOn: '20' }, undefined, false, now)).toBe('Adult');
    expect(kindFor({ age: 7, bornOn: '2020-' }, undefined, false, now)).toBe('Child');
    expect(kindFor({ age: 9, bornOn: '1930', passedAway: true }, undefined, false, now)).toBe('Child');
  });
});

describe('partnerChoices', () => {
  const dada = member({ id: 'dada' });
  const papa = member({ id: 'papa', parentIds: ['dada'] });
  const bua = member({ id: 'bua', parentIds: ['dada'] });
  const mummy = member({ id: 'mummy' });
  const ravi = member({ id: 'ravi' });
  const kid = member({ id: 'kid', parentIds: ['papa', 'mummy', 'ravi'], parentKinds: { papa: 'birth', mummy: 'birth', ravi: 'step' } });
  const family = [dada, papa, bua, mummy, ravi, kid];
  const idsOf = (list: { id: string }[]) => list.map((m) => m.id);

  it('leaves out themself, those above and below, brothers and sisters, and aunts and uncles', () => {
    expect(idsOf(partnerChoices('papa', family))).toEqual(['mummy', 'ravi']);
    expect(idsOf(partnerChoices('kid', family))).toEqual([]);
    expect(idsOf(partnerChoices('bua', family))).toEqual(['mummy', 'ravi']);
    expect(idsOf(partnerChoices('mummy', family))).toEqual(['dada', 'papa', 'bua', 'ravi']);
  });

  // Cousins do marry in many families, and it is not for Sukoon to say otherwise.
  it('offers a cousin', () => {
    const cousin = member({ id: 'cousin', parentIds: ['bua'] });
    expect(idsOf(partnerChoices('kid', [...family, cousin]))).toEqual(['cousin']);
  });

  it('offers everyone to a new member', () => {
    expect(partnerChoices(undefined, family)).toHaveLength(6);
  });

  it('leaves out a parent just picked in the form', () => {
    expect(idsOf(partnerChoices(undefined, family, ['dada']))).not.toContain('dada');
    expect(idsOf(partnerChoices('mummy', family, ['ravi']))).toEqual(['dada', 'papa', 'bua']);
  });
});
