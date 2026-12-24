// Shared domain types. Plain data only: no behaviour lives here.

/** Traffic-light level of a check-in result. */
export type Light = 'green' | 'yellow' | 'red';

/** Language a person is speaking or has chosen. "Hinglish" is Hindi in Roman script. */
export type Lang = 'English' | 'Hindi' | 'Hinglish';

/** 'Unspecified' when no gender was chosen; it is shown as a dash, never guessed. */
export type Gender = 'Female' | 'Male' | 'Other' | 'Unspecified';

/** Adult or child profile. Used for copy and questions. */
export type MemberKind = 'Adult' | 'Child';

/** A parent by birth, or a step or adoptive parent. Only birth parents count for family history. */
export type ParentKind = 'birth' | 'step';

/** One person in the family, stored on the phone. */
export type Member = {
  id: string;
  name: string;
  /** Whole years, worked out when the person is read (see domain/age). For someone who has died, the age they lived to. */
  age: number;
  /** The age in months, for a child under two whose months are known. */
  ageMonths?: number;
  /** The birth date as far as it is known: YYYY-MM-DD, YYYY-MM or YYYY. Null when only an age was given. */
  bornOn: string | null;
  /** The day the stored age was typed, YYYY-MM-DD; ages are counted on from it. */
  ageNotedOn: string | null;
  /** True for someone who has died. They stay in the tree and in family history, and get no check-ins. */
  passedAway: boolean;
  gender: Gender;
  kind: MemberKind;
  /** Index of the avatar face. */
  face: number;
  /** How this person relates to the account holder, e.g. "Mother". */
  relation: string;
  heightCm?: number;
  weightKg?: number;
  bloodGroup?: string;
  conditions: string[];
  allergies: string[];
  medicines: string[];
  vaccines: string;
  /** Conditions that run in the family, e.g. "diabetes". Passed down to children. */
  familyFlags: string[];
  /** Ids of this person's parents, by birth and step together; parentKinds says which is which. */
  parentIds: string[];
  /** What kind of parent each id in parentIds is. One that is not listed here is a birth parent. */
  parentKinds: Record<string, ParentKind>;
  /** Ids of husbands, wives or partners, in the order they were linked. The link always goes both ways. */
  partnerIds: string[];
  /** ISO 8601 timestamp. */
  createdAt: string;
};

/**
 * What a check-in suggests the person should do. It is guidance only, so it holds
 * no disease names, probabilities or medicine doses.
 */
export type TriageSuggestion = {
  light: Light;
  heading: string;
  reasons: string[];
  doNow: string[];
  watchFor: string[];
  howToWatch: string[];
  doctor: string;
  /** True when the result came from the practice conversation, not a real assessment. */
  practice: boolean;
};
