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
    // Two runs joined, or a run with a letter or a short name beside it.
    'abcd1234',
    'abc12345',
    '1234abcd',
    'a1234567',
    '12345678a',
    '1q2w3e4r',
    'ravi1234',
    // The word with letters swapped, with something in front, or said twice.
    'p@ssw0rd',
    'P@ssw0rd123',
    '123password',
    'passwordpassword',
    'sukoonsukoon',
    'sukoon sukoon 1',
    'abcabcabc',
    'सुकून123',
    '१२३सुकून',
    'पासवर्ड1',
    'परिवार@2026',
    'मम्मीपापा',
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
    'mummy papa ka ghar',
    'मम्मी पापा का घर',
    'neemchai neemchai', // long enough once
    'x7abcK9q', // three in a row by chance
  ])('is good enough: "%s"', (password) => {
    expect(passwordProblem(password)).toBeNull();
  });
});
