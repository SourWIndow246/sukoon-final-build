// The sentences that change with a number, as they are read.

import { names, treeCopy } from '../../src/family/treeCopy';

describe('what a removal takes with it', () => {
  test.each([
    [0, 0, 'This deletes their page from this phone. It cannot be undone.'],
    [1, 1, 'This deletes their page, 1 check-in and 1 prescription with its photo from this phone. It cannot be undone.'],
    [2, 2, 'This deletes their page, 2 check-ins and 2 prescriptions with their photos from this phone. It cannot be undone.'],
  ])('in English: %i and %i', (c, p, said) => expect(treeCopy('English').removeWhat(c, p)).toBe(said));

  test.each([
    [0, 0, 'इस फ़ोन से उनका पेज हट जाएगा। यह वापस नहीं आएगा।'],
    [0, 1, 'इस फ़ोन से उनका पेज और फ़ोटो समेत 1 पर्ची हट जाएँगे। ये वापस नहीं आएँगे।'],
    [1, 1, 'इस फ़ोन से उनका पेज, 1 बातचीत और फ़ोटो समेत 1 पर्ची हट जाएँगे। ये वापस नहीं आएँगे।'],
    [2, 2, 'इस फ़ोन से उनका पेज, 2 बातचीत और फ़ोटो समेत 2 पर्चियाँ हट जाएँगे। ये वापस नहीं आएँगे।'],
  ])('in Hindi: %i and %i', (c, p, said) => expect(treeCopy('Hindi').removeWhat(c, p)).toBe(said));

  test.each([
    [0, 0, 'Is phone se unka page hat jayega. Yeh wapas nahi aayega.'],
    [0, 1, 'Is phone se unka page aur photo samet 1 parchi hat jayenge. Ye wapas nahi aayenge.'],
    [1, 1, 'Is phone se unka page, 1 baatcheet aur photo samet 1 parchi hat jayenge. Ye wapas nahi aayenge.'],
    [2, 2, 'Is phone se unka page, 2 baatcheet aur photo samet 2 parchiyan hat jayenge. Ye wapas nahi aayenge.'],
  ])('in Hinglish: %i and %i', (c, p, said) => expect(treeCopy('Hinglish').removeWhat(c, p)).toBe(said));
});

test('a long list of names counts the rest, and says "and" once', () => {
  const people = ['A', 'B', 'C', 'D', 'E'];
  expect(names(people, 'English', 4)).toBe('A, B, C and 2 more');
  expect(names(people, 'Hindi', 4)).toBe('A, B, C और 2 अन्य');
  expect(names(people, 'Hinglish', 4)).toBe('A, B, C aur 2 anya');
});

test('one person is not "people" in any language', () => {
  expect(treeCopy('English').size(1, 1)).toBe('1 person');
  expect(treeCopy('Hindi').size(1, 1)).toBe('1 व्यक्ति');
  expect(treeCopy('Hinglish').size(1, 1)).toBe('1 vyakti');
});
