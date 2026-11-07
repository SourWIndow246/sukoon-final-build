// The rules behind the add / edit member form: what counts as a valid name and age, what a
// half-filled form becomes when it is saved, and who may be picked as a parent. Plain functions
// over plain data; the screens only collect what the person types and hand it to these.

import { randomUUID } from 'expo-crypto';

import { createsCycle } from './family';
import type { Gender, Member, MemberKind } from './types';

/** Quick picks for the lists, as in the spec. Medicines get none: there is no short common list. */
export const CONDITION_SUGGESTIONS = ['Diabetes', 'BP', 'Thyroid', 'Asthma', 'Heart disease', 'Fatty liver'];
export const ALLERGY_SUGGESTIONS = ['Penicillin', 'Sulfa', 'Peanuts', 'Dust', 'Lactose'];

/** Conditions that can run in a family. Stored as written here; the screen capitalises them. */
// The list lives with the bloodline rules, which read conditions against it.
export { FAMILY_FLAGS } from './family';

export const BLOOD_GROUPS = ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−'];

export const GENDERS: Gender[] = ['Female', 'Male', 'Other'];

export const KINDS: MemberKind[] = ['Adult', 'Child'];

/** Chips under the relation field, so most people never have to type it. */
export const QUICK_RELATIONS = [
  'Papa',
  'Mummy',
  'Dadi',
  'Dada',
  'Nani',
  'Nana',
  'Son',
  'Daughter',
  'Husband',
  'Wife',
  'Self',
];

const NAME_MAX = 40;
const AGE_MAX = 120;
/** A person has at most two biological parents. */
export const PARENTS_MAX = 2;

/** Under this age a person is a child unless the user says otherwise. */
const ADULT_AGE = 18;

const NAME_REQUIRED = 'Please enter a name';
const NAME_TOO_LONG = `Please use ${NAME_MAX} letters or fewer`;
const AGE_INVALID = `Please enter an age between 0 and ${AGE_MAX}`;

/** Child under 18, adult from 18. With no age yet there is nothing to go on, so adult. */
export function defaultKind(age: number | undefined): MemberKind {
  return age !== undefined && age < ADULT_AGE ? 'Child' : 'Adult';
}

/**
 * What is wrong with the first step, keyed by field (`name`, `age`), in plain words for the
 * screen to show under the field. An empty object means the basics are fine.
 */
export function validateBasics(f: Partial<Member>): Record<string, string> {
  const errors: Record<string, string> = {};

  const name = (f.name ?? '').trim();
  if (name === '') errors.name = NAME_REQUIRED;
  else if (name.length > NAME_MAX) errors.name = NAME_TOO_LONG;

  const { age } = f;
  if (age === undefined || !Number.isInteger(age) || age < 0 || age > AGE_MAX) errors.age = AGE_INVALID;

  return errors;
}

/** Numbers are typed as text so that "6." is allowed on the way to "6.5". Blank or unreadable is no number. */
export function toNumber(text: string): number | undefined {
  const trimmed = text.trim();
  if (trimmed === '') return undefined;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : undefined;
}

/** What the number fields keep from whatever is typed or pasted: digits, and optionally one point. */
export function digitsOnly(text: string, allowPoint = false): string {
  if (!allowPoint) return text.replace(/\D/g, '');
  const kept = text.replace(/[^\d.]/g, '');
  const point = kept.indexOf('.');
  return point === -1 ? kept : kept.slice(0, point + 1) + kept.slice(point + 1).replace(/\./g, '');
}

/** The three number fields, as typed. */
export type NumberTexts = { age: string; height: string; weight: string };

/** The form with its typed numbers read in. A number that is blank or unreadable is left out. */
export function withNumbers(values: Partial<Member>, texts: NumberTexts): Partial<Member> {
  // The text is the truth for these three, so whatever `values` held for them is dropped first.
  const form: Partial<Member> = { ...values };
  delete form.age;
  delete form.heightCm;
  delete form.weightKg;

  const age = toNumber(texts.age);
  const heightCm = toNumber(texts.height);
  const weightKg = toNumber(texts.weight);
  if (age !== undefined) form.age = age;
  if (heightCm !== undefined) form.heightCm = heightCm;
  if (weightKg !== undefined) form.weightKg = weightKg;
  return form;
}

/** The number fields' text for a saved member, or blank fields for a new one. */
export function textsOf(existing: Member | undefined): NumberTexts {
  return {
    age: existing ? String(existing.age) : '',
    height: existing?.heightCm !== undefined ? String(existing.heightCm) : '',
    weight: existing?.weightKg !== undefined ? String(existing.weightKg) : '',
  };
}

/** Where a new member's id and time come from. Tests swap this for fixed values. */
export type MemberDeps = {
  newId: () => string;
  /** The current time as an ISO 8601 string. */
  now: () => string;
};

const defaultDeps: MemberDeps = {
  newId: randomUUID,
  now: () => new Date().toISOString(),
};

/** A height or weight only counts when it is a real, positive measurement. */
const measure = (value: number | undefined): number | undefined =>
  value !== undefined && Number.isFinite(value) && value > 0 ? value : undefined;

/**
 * The member a filled-in form stands for. Every field the form left empty gets its plain default
 * (empty lists, no measurements), so saving after step 1 alone is fine. An existing member keeps
 * their id and the time they were added; nothing else is copied from them, because the form
 * already holds every field. Throws if the basics are not valid: the screen checks first.
 */
export function toMember(
  f: Partial<Member>,
  existing?: Member,
  deps: MemberDeps = defaultDeps,
): Member {
  const errors = validateBasics(f);
  const [first] = Object.values(errors);
  if (first !== undefined) throw new Error(first);

  const age = f.age as number; // validateBasics has made sure it is a whole number
  const kind = f.kind ?? defaultKind(age);
  const heightCm = measure(f.heightCm);
  const weightKg = measure(f.weightKg);

  return {
    id: existing?.id ?? f.id ?? deps.newId(),
    name: (f.name ?? '').trim(),
    age,
    gender: f.gender ?? 'Unspecified',
    kind,
    face: f.face ?? 0,
    relation: (f.relation ?? '').trim(),
    // Left out, not set to undefined, when never filled in: the same shape the database reads back.
    ...(heightCm !== undefined && { heightCm }),
    ...(weightKg !== undefined && { weightKg }),
    ...(f.bloodGroup !== undefined && f.bloodGroup !== '' && { bloodGroup: f.bloodGroup }),
    conditions: f.conditions ?? [],
    allergies: f.allergies ?? [],
    medicines: f.medicines ?? [],
    vaccines: (f.vaccines ?? '').trim(),
    // What runs in the family is asked of adults only; a child gets it through their parents.
    familyFlags: kind === 'Adult' ? (f.familyFlags ?? []) : [],
    parentIds: [...new Set(f.parentIds ?? [])].slice(0, PARENTS_MAX),
    createdAt: existing?.createdAt ?? f.createdAt ?? deps.now(),
  };
}

/**
 * Who can be picked as a parent of the member being edited (`undefined` for someone new): everyone
 * except the member themself and anyone whose link would make a loop, such as their own child.
 */
export function parentChoices(memberId: string | undefined, members: Member[]): Member[] {
  return members.filter(
    (candidate) =>
      candidate.id !== memberId && (memberId === undefined || !createsCycle(memberId, candidate.id, members)),
  );
}
