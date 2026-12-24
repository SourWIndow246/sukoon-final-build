// The rules behind the add / edit member form: what counts as a valid name and age, what a
// half-filled form becomes when it is saved, and who may be picked as a parent. Plain functions
// over plain data; the screens only collect what the person types and hand it to these.

import { randomUUID } from 'expo-crypto';

import { ADULT_AGE, AGE_MAX, ageFromBirth, ageIsKnown, dayOf, isBornOn, MONTHS_SHOWN_UNDER } from './age';
import { birthParentIds, createsCycle, PARENTS_MAX, STEP_PARENTS_MAX } from './family';
import { pick } from './language';
import type { Gender, Lang, Member, MemberKind, ParentKind } from './types';

/** Quick picks for the lists, as in the spec. Medicines get none: there is no short common list. */
export const CONDITION_SUGGESTIONS = ['Diabetes', 'High BP', 'Thyroid', 'Asthma', 'Heart disease', 'Fatty liver'];
export const ALLERGY_SUGGESTIONS = ['Penicillin', 'Sulfa', 'Peanuts', 'Dust', 'Lactose'];

/** Conditions that can run in a family. Stored as written here; the screen capitalises them. */
// The list lives with the bloodline rules, which read conditions against it.
export { FAMILY_FLAGS, PARENTS_MAX, STEP_PARENTS_MAX } from './family';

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
  'Brother',
  'Sister',
  'Son',
  'Daughter',
  'Husband',
  'Wife',
  'Self',
];

const NAME_MAX = 40;

const nameRequired = (lang: Lang) => pick(lang, 'Please enter a name', 'कृपया नाम लिखें', 'Naam likhiye');
const nameTooLong = (lang: Lang) =>
  pick(lang, `Please use ${NAME_MAX} letters or fewer`, `कृपया ${NAME_MAX} या उससे कम अक्षर लिखें`, `${NAME_MAX} ya usse kam akshar likhiye`);
const ageInvalid = (lang: Lang) =>
  pick(lang, `Please enter an age between 0 and ${AGE_MAX}`, `कृपया 0 से ${AGE_MAX} के बीच की उम्र लिखें`, `0 se ${AGE_MAX} ke beech ki umar likhiye`);
const MONTHS_MAX = MONTHS_SHOWN_UNDER - 1;
const monthsInvalid = (lang: Lang) =>
  pick(lang, `Please enter months between 0 and ${MONTHS_MAX}`, `कृपया 0 से ${MONTHS_MAX} के बीच महीने लिखें`, `0 se ${MONTHS_MAX} ke beech mahine likhiye`);
const bornOnInvalid = (lang: Lang) =>
  pick(lang, 'Please check the date of birth', 'कृपया जन्म की तारीख जाँचें', 'Janam ki taareekh check kijiye');

/** Child under 18, adult from 18. With no age yet there is nothing to go on, so adult. */
export function defaultKind(age: number | undefined): MemberKind {
  return age !== undefined && age < ADULT_AGE ? 'Child' : 'Adult';
}

/**
 * How old the form says they are on `today`, and the birth date that goes with it. The form may be
 * half filled, so there may be no age yet. Saving and the Adult / Child chip both go by this.
 */
function ageGiven(f: Partial<Member>, existing: Member | undefined, today: string): Partial<Pick<Member, 'age' | 'ageMonths'>> & Pick<Member, 'bornOn'> {
  const passedAway = f.passedAway ?? existing?.passedAway ?? false;
  let bornOn = f.bornOn === undefined ? (existing?.bornOn ?? null) : f.bornOn;
  let ageMonths = f.ageMonths;
  // An age or months typed over the ones shown are what the person means now: a birth date or months
  // left from before would only undo it.
  if (existing !== undefined && !passedAway) {
    const ageTyped = f.age !== undefined && f.age !== existing.age;
    const monthsTyped = ageMonths !== undefined && ageMonths !== existing.ageMonths;
    if ((ageTyped || monthsTyped) && bornOn === existing.bornOn) bornOn = null;
    if (ageTyped && !monthsTyped) ageMonths = undefined;
  }
  if (bornOn !== null && !passedAway && isBornOn(bornOn, today)) return { ...ageFromBirth(bornOn, today), bornOn };
  if (ageMonths !== undefined) return { age: Math.floor(ageMonths / 12), ageMonths, bornOn };
  return { ...(f.age !== undefined && { age: f.age }), bornOn };
}

/**
 * Adult or child while a form is open. A tapped chip always wins. Until one is tapped, an age, months
 * or birth date that crosses 18 (12 corrected to 45, or a child who has grown up) takes the kind with
 * it; otherwise what was saved stays.
 */
export function kindFor(form: Partial<Member>, existing: Member | undefined, touched: boolean, now: Date = new Date()): MemberKind {
  const { age } = ageGiven(form, existing, dayOf(now));
  if (touched && form.kind !== undefined) return form.kind;
  if (existing === undefined || (age !== undefined && defaultKind(age) !== defaultKind(existing.age))) return defaultKind(age);
  return form.kind ?? existing.kind;
}

/**
 * What is wrong with the first step, keyed by field (`name`, `age`, `ageMonths`, `bornOn`), in plain
 * words for the screen to show under the field. An empty object means the basics are fine. How old
 * someone is can be given as an age, as months for a baby, or as a birth date; for someone who has
 * died it is the age they lived to, and may be left empty.
 */
export function validateBasics(f: Partial<Member>, { lang = 'English', now = new Date() }: { lang?: Lang; now?: Date } = {}): Record<string, string> {
  const errors: Record<string, string> = {};

  const name = (f.name ?? '').trim();
  if (name === '') errors.name = nameRequired(lang);
  else if (name.length > NAME_MAX) errors.name = nameTooLong(lang);

  const { age, ageMonths, bornOn } = f;
  const hasBirth = bornOn !== undefined && bornOn !== null;
  if (hasBirth && !isBornOn(bornOn, dayOf(now))) errors.bornOn = bornOnInvalid(lang);
  if (ageMonths !== undefined && (!Number.isInteger(ageMonths) || ageMonths < 0 || ageMonths > MONTHS_MAX)) errors.ageMonths = monthsInvalid(lang);
  if (age === undefined ? !hasBirth && ageMonths === undefined && f.passedAway !== true : !Number.isInteger(age) || age < 0 || age > AGE_MAX) {
    errors.age = ageInvalid(lang);
  }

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
    age: existing && ageIsKnown(existing) ? String(existing.age) : '',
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

/** Stands in for an age nobody knows, so an old person's leaf is not a child's. Never shown: see ageIsKnown. */
const UNKNOWN_AGE: Record<MemberKind, number> = { Adult: 75, Child: 10 };

/** How old the form says they are, and what that is known from. */
function ageFrom(f: Partial<Member>, existing: Member | undefined, today: string): Pick<Member, 'age' | 'ageMonths' | 'bornOn' | 'ageNotedOn'> {
  const passedAway = f.passedAway ?? existing?.passedAway ?? false;
  const given = ageGiven(f, existing, today);
  if (given.age === undefined) {
    // Only someone who has died can be without an age: validateBasics has made sure of it.
    return { age: UNKNOWN_AGE[f.kind ?? 'Adult'], bornOn: given.bornOn, ageNotedOn: null };
  }
  const age = given.age;
  // An age nobody knew is not "the same" as one typed now, even when it is the number that stood in for it.
  const same =
    existing !== undefined &&
    ageIsKnown(existing) &&
    age === existing.age &&
    given.ageMonths === existing.ageMonths &&
    passedAway === existing.passedAway;
  return { ...given, age, ageNotedOn: same ? existing.ageNotedOn : today };
}

/** The parents to save, each once and in order: two by birth and two step parents at most, with their kinds. */
function parentsFrom(f: Partial<Member>, existing: Member | undefined): Pick<Member, 'parentIds' | 'parentKinds'> {
  const parentKinds: Record<string, ParentKind> = {};
  const left = { birth: PARENTS_MAX, step: STEP_PARENTS_MAX };
  for (const id of new Set(f.parentIds ?? [])) {
    const kind = f.parentKinds?.[id] ?? existing?.parentKinds[id] ?? 'birth';
    if (left[kind]-- > 0) parentKinds[id] = kind;
  }
  return { parentIds: [...new Set(f.parentIds ?? [])].filter((id) => id in parentKinds), parentKinds };
}

/**
 * The member a filled-in form stands for. Every field the form left empty gets its plain default
 * (empty lists, no measurements), so saving after step 1 alone is fine. An existing member keeps
 * their id and the time they were added. Their partners, the kinds of their parents, their birth date
 * and whether they have died are kept too when the form says nothing about them (`undefined`), so a
 * form that does not show those cannot wipe them; nothing else is copied. Throws if the basics are
 * not valid: the screen checks first.
 */
export function toMember(
  f: Partial<Member>,
  existing?: Member,
  deps: MemberDeps = defaultDeps,
): Member {
  const now = deps.now();
  const errors = validateBasics(f, { now: new Date(now) });
  const [first] = Object.values(errors);
  if (first !== undefined) throw new Error(first);

  const age = ageFrom(f, existing, dayOf(new Date(now)));
  const kind = f.kind ?? defaultKind(age.age);
  const heightCm = measure(f.heightCm);
  const weightKg = measure(f.weightKg);

  return {
    id: existing?.id ?? f.id ?? deps.newId(),
    name: (f.name ?? '').trim(),
    ...age,
    passedAway: f.passedAway ?? existing?.passedAway ?? false,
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
    ...parentsFrom(f, existing),
    partnerIds: [...new Set(f.partnerIds ?? existing?.partnerIds ?? [])],
    createdAt: existing?.createdAt ?? f.createdAt ?? now,
  };
}

/**
 * Who can be picked as a parent of the member being edited (`undefined` for someone new): everyone
 * except the member themself, their husband or wife (`partnerIds`: pass the ones picked in the form,
 * or the saved ones are used) and anyone whose link would make a loop, such as their own child.
 */
export function parentChoices(
  memberId: string | undefined,
  members: Member[],
  partnerIds: string[] = members.find((m) => m.id === memberId)?.partnerIds ?? [],
): Member[] {
  return members.filter(
    (candidate) =>
      candidate.id !== memberId &&
      !partnerIds.includes(candidate.id) &&
      (memberId === undefined || !createsCycle(memberId, candidate.id, members)),
  );
}

/** How far up each person's line everyone above them is, themself at 0. `up` gives a person's parents. */
function linesUp(id: string, members: Member[], up: (m: Member) => string[]): Map<string, number> {
  const found = new Map([[id, 0]]);
  const waiting = [id];
  for (let next = waiting.shift(); next !== undefined; next = waiting.shift()) {
    const person = members.find((m) => m.id === next);
    for (const parentId of person ? up(person) : []) {
      if (found.has(parentId)) continue;
      found.set(parentId, (found.get(next) as number) + 1);
      waiting.push(parentId);
    }
  }
  return found;
}

/**
 * Who can be picked as a partner of the member being edited (`undefined` for someone new): everyone
 * except themself, anyone above or below them (step parents too), brothers and sisters, and aunts,
 * uncles, nephews and nieces by birth. It catches a wrong tap; cousins are offered. Pass the parents
 * picked in the form as `parentIds` and they are left out too.
 */
export function partnerChoices(memberId: string | undefined, members: Member[], parentIds: string[] = []): Member[] {
  if (memberId === undefined) return members.filter((candidate) => !parentIds.includes(candidate.id));
  const mine = linesUp(memberId, members, birthParentIds);
  const above = linesUp(memberId, members, (m) => m.parentIds);
  return members.filter((candidate) => {
    if (parentIds.includes(candidate.id) || above.has(candidate.id) || linesUp(candidate.id, members, (m) => m.parentIds).has(memberId)) return false;
    const theirs = linesUp(candidate.id, members, birthParentIds);
    return ![...theirs].some(([id, depth]) => mine.has(id) && Math.min(depth, mine.get(id) as number) <= 1);
  });
}
