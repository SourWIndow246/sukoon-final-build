import {
  CODE_MAX_LENGTH,
  CODE_MIN_LENGTH,
  isCode,
  isEmail,
  normaliseCode,
  normaliseEmail,
} from '../../src/auth/emailRules';

describe('normaliseEmail', () => {
  it('trims and lower-cases', () => {
    expect(normaliseEmail('  A@B.com ')).toBe('a@b.com');
  });

  it('leaves an already clean address alone', () => {
    expect(normaliseEmail('asha.rao@example.in')).toBe('asha.rao@example.in');
  });
});

describe('isEmail', () => {
  it.each(['a@b.com', 'asha.rao+family@example.co.in', '  Papa@Home.In '])('accepts %j', (value) => {
    expect(isEmail(value)).toBe(true);
  });

  it.each(['', 'asha', 'asha@', '@example.com', 'asha@example', 'asha @example.com', 'a@b@c.com'])(
    'rejects %j',
    (value) => {
      expect(isEmail(value)).toBe(false);
    },
  );
});

describe('isCode', () => {
  // The Supabase project decides how long the emailed code is (6 to 10 digits); the app must take
  // any of them. The live project sends 8.
  it('accepts six to ten digits, ignoring spaces', () => {
    expect(isCode('123456')).toBe(true);
    expect(isCode('123 456')).toBe(true);
    expect(isCode(' 1 2 3 4 5 6 ')).toBe(true);
    expect(isCode('1234567')).toBe(true);
    expect(isCode('12345678')).toBe(true);
    expect(isCode('1234 5678')).toBe(true);
    expect(isCode('123456789')).toBe(true);
    expect(isCode('1234567890')).toBe(true);
  });

  it('rejects too few, too many or non-digit input', () => {
    expect(isCode('12345')).toBe(false);
    expect(isCode('12345678901')).toBe(false);
    expect(isCode('12345a')).toBe(false);
    expect(isCode('1234567a')).toBe(false);
    expect(isCode('')).toBe(false);
  });

  it('names the shortest and longest code it takes', () => {
    expect(CODE_MIN_LENGTH).toBe(6);
    expect(CODE_MAX_LENGTH).toBe(10);
  });
});

describe('normaliseCode', () => {
  it('strips spaces so the code can be sent as typed or pasted', () => {
    expect(normaliseCode('123 456')).toBe('123456');
    expect(normaliseCode(' 1 2 3 ')).toBe('123');
  });
});
