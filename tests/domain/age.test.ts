/** @jest-environment node */
// How old someone is today, from a birth date or from the age that was typed and the day it was
// typed on. Every check that depends on age (a baby's fever, 60 and over) reads what this gives.

import { ageFromBirth, currentAge, dayOf, isBornOn, monthsBetween } from '../../src/domain/age';

const base = { age: 40, ageNotedOn: '2026-12-24', bornOn: null, passedAway: false };

describe('isBornOn', () => {
  it.each(['2020', '2020-02', '2020-02-29', '1931-12-31'])('takes %p', (text) => {
    expect(isBornOn(text)).toBe(true);
  });

  it.each(['', '20', '2020-13', '2020-00', '2021-02-29', '2020-2-1', '2020-02-30', '12/02/2020', 'soon'])('refuses %p', (text) => {
    expect(isBornOn(text)).toBe(false);
  });

  it('refuses a day, month or year that has not come yet, and more than 120 years ago', () => {
    const today = '2026-12-24';
    expect(isBornOn('2026-12-24', today)).toBe(true);
    expect(isBornOn('2026-12-25', today)).toBe(false);
    expect(isBornOn('2026-12', today)).toBe(true);
    expect(isBornOn('2027-01', today)).toBe(false);
    expect(isBornOn('2027', today)).toBe(false);
    expect(isBornOn('1906', today)).toBe(true);
    expect(isBornOn('1850', today)).toBe(false);
  });
});

describe('monthsBetween', () => {
  it('counts whole months only', () => {
    expect(monthsBetween('2026-08-24', '2026-12-24')).toBe(4);
    expect(monthsBetween('2026-08-25', '2026-12-24')).toBe(3);
    expect(monthsBetween('2025-12-31', '2026-02-28')).toBe(1);
    expect(monthsBetween('2026-12-24', '2026-12-24')).toBe(0);
  });

  it('is never less than nothing, for a phone whose clock went back', () => {
    expect(monthsBetween('2027-01-01', '2026-12-24')).toBe(0);
  });
});

describe('ageFromBirth', () => {
  it('counts a birthday on the day itself, not before', () => {
    expect(ageFromBirth('1966-12-25', '2026-12-24')).toEqual({ age: 59 });
    expect(ageFromBirth('1966-12-24', '2026-12-24')).toEqual({ age: 60 });
  });

  it('gives months under two years, and only years from two', () => {
    expect(ageFromBirth('2026-08-10', '2026-12-24')).toEqual({ age: 0, ageMonths: 4 });
    expect(ageFromBirth('2025-06-10', '2026-12-24')).toEqual({ age: 1, ageMonths: 18 });
    expect(ageFromBirth('2024-12-24', '2026-12-24')).toEqual({ age: 2 });
  });

  // A baby counted as older than it is would skip the questions asked for the very young.
  it('counts a baby as young as it could be when only the month is known', () => {
    expect(ageFromBirth('2026-09', '2026-12-01')).toEqual({ age: 0, ageMonths: 2 });
    expect(ageFromBirth('2026-12', '2026-12-24')).toEqual({ age: 0, ageMonths: 0 });
  });

  it('gives no months when only the year is known, and stays careful with a baby', () => {
    expect(ageFromBirth('2026', '2026-12-24')).toEqual({ age: 0 });
    expect(ageFromBirth('2025', '2026-12-24')).toEqual({ age: 0 });
  });

  // An older person counted as younger would miss the rule for 60 and over.
  it('counts everyone else as old as they could be', () => {
    expect(ageFromBirth('1966-12', '2026-12-01')).toEqual({ age: 60 });
    expect(ageFromBirth('1966', '2026-01-02')).toEqual({ age: 60 });
  });

  it('stops at 120', () => {
    expect(ageFromBirth('1900', '2026-12-24')).toEqual({ age: 120 });
  });
});

describe('currentAge', () => {
  it('moves a typed age on by whole years since the day it was typed', () => {
    expect(currentAge({ ...base, age: 59 }, '2027-12-23')).toEqual({ age: 59 });
    expect(currentAge({ ...base, age: 59 }, '2027-12-24')).toEqual({ age: 60 });
    expect(currentAge({ ...base, age: 4 }, '2029-01-01')).toEqual({ age: 6 });
  });

  it('moves typed months on too, and into years', () => {
    const baby = { ...base, age: 0, ageMonths: 4 };
    expect(currentAge(baby, '2026-12-24')).toEqual({ age: 0, ageMonths: 4 });
    expect(currentAge(baby, '2027-02-24')).toEqual({ age: 0, ageMonths: 6 });
    expect(currentAge(baby, '2027-08-24')).toEqual({ age: 1, ageMonths: 12 });
    expect(currentAge(baby, '2028-08-24')).toEqual({ age: 2 });
  });

  it('leaves the age alone when the day it was typed is not known', () => {
    expect(currentAge({ ...base, ageNotedOn: null }, '2036-01-01')).toEqual({ age: 40 });
  });

  it('goes by the birth date when there is one', () => {
    expect(currentAge({ ...base, bornOn: '1990-01-01' }, '2026-12-24')).toEqual({ age: 36 });
  });

  it('goes by the typed age when the saved birth date is damaged', () => {
    expect(currentAge({ ...base, bornOn: 'soon' }, '2026-12-24')).toEqual({ age: 40 });
  });

  it('stands still for someone who has died: it is the age they lived to', () => {
    expect(currentAge({ ...base, age: 81, bornOn: '1930', passedAway: true }, '2036-12-24')).toEqual({ age: 81 });
  });

  it('stops at 120', () => {
    expect(currentAge({ ...base, age: 119 }, '2036-12-24')).toEqual({ age: 120 });
  });
});

describe('dayOf', () => {
  it("is the phone's own day", () => {
    expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
