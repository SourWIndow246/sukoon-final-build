import { formatDate, formatDateTime, formatDay, formatTime } from '../../src/domain/dateText';

// Built from local parts, so the expected text is the same in every time zone.
const afternoon = new Date(2026, 9, 20, 15, 30);

describe('formatDate', () => {
  it('writes the day, a short month and the year', () => {
    expect(formatDate(afternoon)).toBe('20 Oct 2026');
  });

  it('does not pad the day', () => {
    expect(formatDate(new Date(2026, 0, 5, 9, 0))).toBe('5 Jan 2026');
  });

  it('names every month', () => {
    const months = Array.from({ length: 12 }, (_, month) => formatDate(new Date(2026, month, 1, 12)).split(' ')[1]);
    expect(months).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
  });
});

describe('formatTime', () => {
  it('uses a 12-hour clock with am and pm', () => {
    expect(formatTime(afternoon)).toBe('3:30 pm');
    expect(formatTime(new Date(2026, 9, 20, 9, 5))).toBe('9:05 am');
  });

  it('reads midnight as 12 am and noon as 12 pm', () => {
    expect(formatTime(new Date(2026, 9, 20, 0, 5))).toBe('12:05 am');
    expect(formatTime(new Date(2026, 9, 20, 12, 0))).toBe('12:00 pm');
  });
});

describe('formatDateTime', () => {
  it('puts the date and the time together', () => {
    expect(formatDateTime(afternoon)).toBe('20 Oct 2026, 3:30 pm');
  });
});

describe('formatDay', () => {
  it('writes a stored YYYY-MM-DD day the way formatDate does, without a time-zone shift', () => {
    expect(formatDay('2026-10-12')).toBe('12 Oct 2026');
    expect(formatDay('2026-01-05')).toBe('5 Jan 2026');
    expect(formatDay('2026-12-31')).toBe(formatDate(new Date(2026, 11, 31)));
  });
});
