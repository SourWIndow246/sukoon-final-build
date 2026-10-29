import { timeAgo } from '../../src/domain/timeAgo';
import type { Lang } from '../../src/domain/types';

/** Local noon, 29 October 2026. Noon keeps tests away from midnight and DST edges. */
const NOW = new Date(2026, 9, 29, 12, 0, 0);

/** The date `days` calendar days before NOW, at local noon. */
function daysBefore(days: number): Date {
  return new Date(2026, 9, 29 - days, 12, 0, 0);
}

const EN: Lang = 'English';
const HI: Lang = 'Hindi';
const HING: Lang = 'Hinglish';

describe('timeAgo', () => {
  it('says today for the same calendar day', () => {
    expect(timeAgo(daysBefore(0), NOW, EN)).toBe('today');
    expect(timeAgo(daysBefore(0), NOW, HING)).toBe('aaj');
    expect(timeAgo(daysBefore(0), NOW, HI)).toBe('आज');
  });

  it('says yesterday for the previous calendar day', () => {
    expect(timeAgo(daysBefore(1), NOW, EN)).toBe('yesterday');
    expect(timeAgo(daysBefore(1), NOW, HING)).toBe('kal');
    expect(timeAgo(daysBefore(1), NOW, HI)).toBe('कल');
  });

  it('counts days from two up to 29', () => {
    expect(timeAgo(daysBefore(2), NOW, EN)).toBe('2 days ago');
    expect(timeAgo(daysBefore(20), NOW, EN)).toBe('20 days ago');
    expect(timeAgo(daysBefore(20), NOW, HING)).toBe('20 din pehle');
    expect(timeAgo(daysBefore(20), NOW, HI)).toBe('20 दिन पहले');
    expect(timeAgo(daysBefore(29), NOW, EN)).toBe('29 days ago');
  });

  it('counts whole months (30 days each) from 30 days', () => {
    expect(timeAgo(daysBefore(30), NOW, EN)).toBe('1 month ago');
    expect(timeAgo(daysBefore(59), NOW, EN)).toBe('1 month ago');
    expect(timeAgo(daysBefore(60), NOW, EN)).toBe('2 months ago');
    expect(timeAgo(daysBefore(95), NOW, EN)).toBe('3 months ago');
    expect(timeAgo(daysBefore(95), NOW, HING)).toBe('3 mahine pehle');
    expect(timeAgo(daysBefore(95), NOW, HI)).toBe('3 महीने पहले');
    expect(timeAgo(daysBefore(364), NOW, EN)).toBe('12 months ago');
  });

  it('uses the singular for one month', () => {
    expect(timeAgo(daysBefore(30), NOW, EN)).toBe('1 month ago');
    expect(timeAgo(daysBefore(30), NOW, HING)).toBe('1 mahina pehle');
    expect(timeAgo(daysBefore(30), NOW, HI)).toBe('1 महीना पहले');
  });

  it('counts years from 365 days', () => {
    expect(timeAgo(daysBefore(365), NOW, EN)).toBe('1 year ago');
    expect(timeAgo(daysBefore(365), NOW, HING)).toBe('1 saal pehle');
    expect(timeAgo(daysBefore(365), NOW, HI)).toBe('1 साल पहले');
    expect(timeAgo(daysBefore(729), NOW, EN)).toBe('1 year ago');
    expect(timeAgo(daysBefore(730), NOW, EN)).toBe('2 years ago');
    expect(timeAgo(daysBefore(1100), NOW, HING)).toBe('3 saal pehle');
    expect(timeAgo(daysBefore(1100), NOW, HI)).toBe('3 साल पहले');
  });

  it('uses calendar days in local time, not 24-hour periods', () => {
    const lateYesterday = new Date(2026, 9, 28, 23, 50);
    const justAfterMidnight = new Date(2026, 9, 29, 0, 10);
    expect(timeAgo(lateYesterday, justAfterMidnight, EN)).toBe('yesterday');
    expect(timeAgo(lateYesterday, justAfterMidnight, HING)).toBe('kal');

    // 23 hours apart but on the same calendar day.
    const earlyToday = new Date(2026, 9, 29, 0, 5);
    const lateToday = new Date(2026, 9, 29, 23, 55);
    expect(timeAgo(earlyToday, lateToday, EN)).toBe('today');
  });

  it('counts across month and year boundaries', () => {
    expect(timeAgo(new Date(2026, 6, 26), NOW, EN)).toBe('3 months ago'); // 95 days
    expect(timeAgo(new Date(2025, 9, 29), NOW, EN)).toBe('1 year ago'); // 365 days
    expect(timeAgo(new Date(2026, 0, 1, 23, 0), new Date(2026, 0, 2, 1, 0), EN)).toBe('yesterday');
  });

  it('treats a date in the future as today', () => {
    expect(timeAgo(new Date(2026, 9, 30, 9, 0), NOW, EN)).toBe('today');
  });
});
