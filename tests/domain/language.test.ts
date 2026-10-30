import { conversationLanguage, detectLanguage, pick } from '../../src/domain/language';

describe('detectLanguage', () => {
  it('treats any Devanagari text as Hindi', () => {
    expect(detectLanguage('मुझे बुखार है', 'English')).toBe('Hindi');
    expect(detectLanguage('मुझे सिर में दर्द है', 'English')).toBe('Hindi');
  });

  it('lets Devanagari win over Roman Hindi words in the same message', () => {
    expect(detectLanguage('mujhe बुखार hai', 'English')).toBe('Hindi');
  });

  it('recognises Roman-script Hindi as Hinglish', () => {
    expect(detectLanguage('mujhe bukhar hai', 'English')).toBe('Hinglish');
    expect(detectLanguage('mujhe sar dard hai', 'English')).toBe('Hinglish');
    expect(detectLanguage('2 din se', 'English')).toBe('Hinglish');
  });

  it('matches Hinglish words case-insensitively and only as whole words', () => {
    expect(detectLanguage('Mujhe BUKHAR hai', 'English')).toBe('Hinglish');
    // "dinner" contains "din" and "chai" contains "hai", but neither is a whole word.
    expect(detectLanguage('dinner with chai', 'Hinglish')).toBe('English');
  });

  it('lets the message language override the fallback preference', () => {
    expect(detectLanguage('I have a headache', 'Hinglish')).toBe('English');
    expect(detectLanguage('I have a fever', 'Hindi')).toBe('English');
  });

  it('keeps the fallback for numbers, punctuation and short acknowledgements', () => {
    expect(detectLanguage('102', 'Hinglish')).toBe('Hinglish');
    expect(detectLanguage('2', 'Hindi')).toBe('Hindi');
    expect(detectLanguage('98.6°', 'Hinglish')).toBe('Hinglish');
    expect(detectLanguage('ok', 'Hindi')).toBe('Hindi');
    expect(detectLanguage('Yes', 'Hinglish')).toBe('Hinglish');
    expect(detectLanguage('none', 'Hindi')).toBe('Hindi');
  });

  it('keeps the fallback for empty or symbol-only text', () => {
    expect(detectLanguage('', 'Hindi')).toBe('Hindi');
    expect(detectLanguage('   ', 'Hinglish')).toBe('Hinglish');
    expect(detectLanguage('?!', 'English')).toBe('English');
  });
});

describe('conversationLanguage', () => {
  it('follows the latest message that establishes a language', () => {
    expect(conversationLanguage(['मुझे बुखार है', 'ab thoda theek hai'], 'English')).toBe('Hinglish');
    expect(conversationLanguage(['mujhe bukhar hai', 'I feel better'], 'English')).toBe('English');
  });

  it('keeps the language through numeric answers', () => {
    expect(conversationLanguage(['मुझे बुखार है', '2'], 'English')).toBe('Hindi');
  });

  it('returns the fallback when there are no messages', () => {
    expect(conversationLanguage([], 'Hinglish')).toBe('Hinglish');
  });
});

describe('pick', () => {
  it('chooses the copy for the language', () => {
    expect(pick('English', 'en', 'hi', 'hing')).toBe('en');
    expect(pick('Hindi', 'en', 'hi', 'hing')).toBe('hi');
    expect(pick('Hinglish', 'en', 'hi', 'hing')).toBe('hing');
  });

  it('works with non-string values', () => {
    expect(pick('Hindi', [1], [2], [3])).toEqual([2]);
  });
});
