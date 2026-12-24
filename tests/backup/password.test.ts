// What counts as too easy a password for a file that may travel through WhatsApp or Drive, where
// anyone who gets it can guess as often as they like. The list is short on purpose: an older person
// who is pushed into a password they forget loses the backup for good.

import { passwordProblem } from '../../src/backup/password';

describe('a password for a new backup', () => {
  it.each(['', 'short', '1234567'])('is too short under 8 characters: "%s"', (password) => {
    expect(passwordProblem(password)).toBe('short');
  });

  it.each([
    '12345678',
    '87654321',
    '19841225', // a birth date
    '25-12-1984',
    '98765 43210', // a phone number, spaced
    '१२३४५६७८', // the same in Devanagari digits
    '123456789012', // long, but only counting up
    '000000000000',
    'aaaaaaaa',
    'abababab',
    'abcdefgh',
    'hgfedcba',
    'qwertyuiop',
    'password',
    'Password1',
    'password@123',
    'Sukoon2026',
    'iloveyou',
    'qwerty123',
  ])('is too easy to guess: "%s"', (password) => {
    expect(passwordProblem(password)).toBe('easy');
  });

  it.each([
    'correct horse',
    'neem chai khidki',
    'नीम चाय खिड़की',
    'Mango-tree-9',
    '730194625817', // twelve digits in no order
    'passwordless lamp',
  ])('is good enough: "%s"', (password) => {
    expect(passwordProblem(password)).toBeNull();
  });
});
