/** @jest-environment node */
import { withSlashes, parseVisitDate, visitDateText } from '../../src/prescriptions/visitDate';

// A fixed "today" so the future-date rule is the same on every day the tests run.
const TODAY = new Date(2026, 9, 31, 15, 30); // 31 Oct 2026, local time

describe('parseVisitDate', () => {
  it.each([
    ['12/10/2026', '2026-10-12'],
    ['1/2/2026', '2026-02-01'],
    ['31/02/2026', null],
    ['12-10-2026', '2026-10-12'],
    ['', null],
    ['01/01/2099', null],
  ])('parseVisitDate(%j)', (text, expected) => {
    expect(parseVisitDate(text, TODAY)).toBe(expected);
  });

  it('accepts today but not tomorrow', () => {
    expect(parseVisitDate('31/10/2026', TODAY)).toBe('2026-10-31');
    expect(parseVisitDate('01/11/2026', TODAY)).toBeNull();
  });

  it('accepts spaces around the date and a leap day, and refuses a leap day in a plain year', () => {
    expect(parseVisitDate('  29/02/2024 ', TODAY)).toBe('2024-02-29');
    expect(parseVisitDate('29/02/2025', TODAY)).toBeNull();
  });

  it.each(['12/10', '12/10/26', 'ab/cd/efgh', '0/1/2026', '12/13/2026', '12/10/2026/1', '2026-10-12'])(
    'refuses %j',
    (text) => {
      expect(parseVisitDate(text, TODAY)).toBeNull();
    },
  );

  it.each([
    ['१२/१०/२०२६', '2026-10-12'],
    ['१/२/२०२६', '2026-02-01'],
    ['१२-१०-२०२६', '2026-10-12'],
    ['12/१०/2026', '2026-10-12'], // mixed digits, as a keyboard that switches script produces
    ['३१/०२/२०२६', null],
    ['०१/०१/२०९९', null],
  ])('reads Devanagari digits: parseVisitDate(%j)', (text, expected) => {
    expect(parseVisitDate(text, TODAY)).toBe(expected);
  });

  it('uses the real clock when no date is given', () => {
    expect(parseVisitDate('01/01/2099')).toBeNull();
    expect(parseVisitDate('01/01/2020')).toBe('2020-01-01');
  });
});

describe('visitDateText', () => {
  it("writes today's date as DD/MM/YYYY", () => {
    expect(visitDateText(TODAY)).toBe('31/10/2026');
    expect(visitDateText(new Date(2026, 0, 5))).toBe('05/01/2026');
  });
});

describe('withSlashes', () => {
  const typed = (text: string) => [...text].reduce((now, letter) => withSlashes(now, now + letter), '');

  it('puts the slashes in while only numbers are typed', () => {
    expect(typed('12102026')).toBe('12/10/2026');
    expect(typed('१२१०२०२६')).toBe('१२/१०/२०२६');
  });

  it('lets a slash be taken away, and puts it back when typing goes on', () => {
    expect(withSlashes('12/', '12')).toBe('12');
    expect(withSlashes('12', '121')).toBe('12/1');
  });

  it('leaves a correction in the middle, a pasted date and other marks alone', () => {
    expect(withSlashes('1/10/2026', '11/10/2026')).toBe('11/10/2026');
    expect(withSlashes('', '12-10-2026')).toBe('12-10-2026');
    expect(withSlashes('1', '1/')).toBe('1/');
  });
});
