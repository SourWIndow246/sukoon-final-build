// Shared builders for the database tests.

import { dayOf } from '../../src/domain/age';
import type { Light, Member, TriageSuggestion } from '../../src/domain/types';

/** A complete member; tests override only the fields they care about. Their age was typed today. */
export function member(overrides: Partial<Member> & Pick<Member, 'id'>): Member {
  return {
    name: overrides.id,
    age: 40,
    bornOn: null,
    ageNotedOn: dayOf(new Date()),
    passedAway: false,
    gender: 'Other',
    kind: 'Adult',
    face: 0,
    relation: 'Family',
    conditions: [],
    allergies: [],
    medicines: [],
    vaccines: '',
    familyFlags: [],
    parentIds: [],
    parentKinds: Object.fromEntries((overrides.parentIds ?? []).map((id) => [id, 'birth' as const])),
    partnerIds: [],
    createdAt: '2026-10-29T00:00:00.000Z',
    ...overrides,
  };
}

/** A complete result for a check-in; tests override only the fields they care about. */
export function suggestion(light: Light, overrides: Partial<TriageSuggestion> = {}): TriageSuggestion {
  return {
    light,
    heading: 'Keep an eye on this',
    reasons: ['Fever for two days'],
    doNow: ['Rest', 'Drink water'],
    watchFor: ['Fever that keeps rising'],
    howToWatch: ['Check temperature twice a day'],
    doctor: 'See a doctor if it is not better in two days.',
    practice: false,
    ...overrides,
  };
}

/** Ids "<prefix>-1", "<prefix>-2", ... so a test can predict them. */
export function ids(prefix = 'id'): () => string {
  let n = 0;
  return () => `${prefix}-${++n}`;
}

/** A clock that returns the given times one after another, then keeps the last one. */
export function clockOf(...times: string[]): () => string {
  let i = 0;
  return () => times[Math.min(i++, times.length - 1)];
}
