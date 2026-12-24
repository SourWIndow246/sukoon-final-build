// Everything the person form holds while it is open, and the person it stands for. Numbers are kept as
// they are typed. What the form works out by itself (a face, a gender from "Dadi") is not in here until
// somebody chooses it by hand, so it can still change with the rest.

import { ageFromBirth, dayOf, isBornOn } from '../domain/age';
import { textsOf, withNumbers } from '../domain/memberForm';
import type { Gender, Member, MemberKind, ParentKind } from '../domain/types';
import { defaultFace } from '../ui/faces';
import { ageEntryOf, ageFields, type AgeEntry } from './age';
import { withPending } from './drafts';
import { genderOfRelation, relationBeside } from './relations';
import { linksBeside, openParentKinds, type Beside } from './start';

export type PersonForm = {
  name: string;
  age: AgeEntry;
  passedAway: boolean;
  /** These four are undefined until chosen by hand. */
  face: number | undefined;
  gender: Gender | undefined;
  relation: string | undefined;
  kind: MemberKind | undefined;
  parentIds: string[];
  parentKinds: Record<string, ParentKind>;
  partnerIds: string[];
  /** When they are being added as somebody's parent: by birth, or step. */
  asParent: ParentKind;
  allergies: string[];
  conditions: string[];
  medicines: string[];
  bloodGroup: string | undefined;
  familyFlags: string[];
  height: string;
  weight: string;
  vaccines: string;
  /** Typed into a list's box and not added with its button yet. */
  allergyDraft: string;
  conditionDraft: string;
  medicineDraft: string;
};

export function openForm(existing: Member | undefined, beside: Beside | null): PersonForm {
  const texts = textsOf(existing);
  const links = existing ?? (beside === null ? { parentIds: [], parentKinds: {}, partnerIds: [] } : linksBeside(beside));
  return {
    name: existing?.name ?? '',
    age: ageEntryOf(existing),
    passedAway: existing?.passedAway ?? false,
    face: existing?.face,
    gender: existing === undefined || existing.gender === 'Unspecified' ? undefined : existing.gender,
    relation: existing?.relation,
    kind: undefined,
    parentIds: links.parentIds,
    parentKinds: links.parentKinds,
    partnerIds: links.partnerIds,
    asParent: beside === null ? 'birth' : (openParentKinds(beside.base)[0] ?? 'birth'),
    allergies: existing?.allergies ?? [],
    conditions: existing?.conditions ?? [],
    medicines: existing?.medicines ?? [],
    bloodGroup: existing?.bloodGroup,
    familyFlags: existing?.familyFlags ?? [],
    height: texts.height,
    weight: texts.weight,
    vaccines: existing?.vaccines ?? '',
    allergyDraft: '',
    conditionDraft: '',
    medicineDraft: '',
  };
}

/** How old they are by what is typed, for choosing a face and ordering a list; undefined while that is not known. */
export function yearsTyped({ age, passedAway }: PersonForm, now: Date = new Date()): number | undefined {
  const { age: years, ageMonths, bornOn } = ageFields(age, passedAway);
  if (years !== undefined) return years;
  if (ageMonths !== undefined && !Number.isNaN(ageMonths)) return Math.floor(ageMonths / 12);
  const today = dayOf(now);
  return !passedAway && bornOn && isBornOn(bornOn, today) ? ageFromBirth(bornOn, today).age : undefined;
}

/** The relation as it stands: chosen, or the one that is certain from whom they are added beside and their gender. */
export function relationOf(form: PersonForm, beside: Beside | null, baseIsYou: boolean): string {
  if (form.relation !== undefined || beside === null) return form.relation ?? '';
  return relationBeside(baseIsYou ? 'Self' : beside.base.relation, beside.link, form.gender);
}

/** The gender as it stands: chosen, or the one the relation names. */
export const genderOf = (form: PersonForm): Gender | undefined => form.gender ?? genderOfRelation(form.relation ?? '');

/** The face as it stands: the one chosen, or saved, or else the one that fits. */
export const faceOf = (form: PersonForm, age: number | undefined): number => form.face ?? defaultFace(age ?? (form.passedAway ? 75 : undefined), genderOf(form));

/** The form as the rules in domain/memberForm take it, with everything typed and not yet added put in. */
export function memberFields(form: PersonForm): Partial<Member> {
  const { height, weight, passedAway } = form;
  return {
    ...withNumbers({}, { age: '', height, weight }),
    ...ageFields(form.age, passedAway),
    name: form.name,
    passedAway,
    ...(form.kind !== undefined && { kind: form.kind }),
    gender: genderOf(form) ?? 'Unspecified',
    parentIds: form.parentIds,
    parentKinds: form.parentKinds,
    partnerIds: form.partnerIds,
    allergies: withPending(form.allergies, form.allergyDraft),
    conditions: withPending(form.conditions, form.conditionDraft),
    medicines: withPending(form.medicines, form.medicineDraft),
    ...(form.bloodGroup !== undefined && { bloodGroup: form.bloodGroup }),
    familyFlags: form.familyFlags,
    vaccines: form.vaccines,
  };
}
