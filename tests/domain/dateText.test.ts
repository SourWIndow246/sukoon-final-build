import { ageText, formatDate, formatDateTime, formatDay, formatTime } from '../../src/domain/dateText';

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

  it('names every month in Hindi, and keeps the short English names in Hinglish', () => {
    const inLang = (lang: 'Hindi' | 'Hinglish') =>
      Array.from({ length: 12 }, (_, month) => formatDate(new Date(2026, month, 1, 12), lang).split(' ')[1]);
    expect(new Set(inLang('Hindi')).size).toBe(12);
    for (const month of inLang('Hindi')) expect(month).toMatch(/^[ऀ-ॿ]+$/);
    expect(inLang('Hinglish')[9]).toBe('Oct');
    expect(formatDate(afternoon, 'Hindi')).toBe('20 अक्टूबर 2026');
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
    expect(formatDateTime(afternoon, 'Hindi')).toBe('20 अक्टूबर 2026, 3:30 pm');
  });
});

describe('formatDay', () => {
  it('writes a stored YYYY-MM-DD day the way formatDate does, without a time-zone shift', () => {
    expect(formatDay('2026-10-12')).toBe('12 Oct 2026');
    expect(formatDay('2026-01-05')).toBe('5 Jan 2026');
    expect(formatDay('2026-12-31')).toBe(formatDate(new Date(2026, 11, 31)));
    expect(formatDay('2026-01-05', 'Hindi')).toBe('5 जनवरी 2026');
  });
});

describe('ageText', () => {
  it('counts years, with one year and a baby said properly', () => {
    expect(ageText(62)).toBe('62 years');
    expect(ageText(1)).toBe('1 year');
    expect(ageText(0)).toBe('Under 1 year');
    expect([62, 1, 0].map((age) => ageText(age, 'Hindi'))).toEqual(['62 साल', '1 साल', '1 साल से कम']);
    expect([62, 1, 0].map((age) => ageText(age, 'Hinglish'))).toEqual(['62 saal', '1 saal', '1 saal se kam']);
  });

  it('uses months for the very young when they are known', () => {
    expect([0, 1, 8].map((months) => ageText(0, 'English', months))).toEqual(['Under 1 month', '1 month', '8 months']);
    expect([0, 1, 8].map((months) => ageText(0, 'Hindi', months))).toEqual(['1 महीने से कम', '1 महीना', '8 महीने']);
    expect([0, 1, 8].map((months) => ageText(0, 'Hinglish', months))).toEqual(['1 mahine se kam', '1 mahina', '8 mahine']);
  });
});
