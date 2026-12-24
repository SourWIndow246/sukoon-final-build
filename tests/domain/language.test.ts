import { conversationLanguage, detectLanguage, pick } from '../../src/domain/language';
import { questionBanks } from '../../src/domain/questions';
import { LANGS } from '../../src/i18n';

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
    expect(detectLanguage('peshab kam', 'English')).toBe('Hinglish');
  });

  it('matches Hinglish words case-insensitively and only as whole words', () => {
    expect(detectLanguage('Mujhe BUKHAR hai', 'English')).toBe('Hinglish');
    // "dinner" contains "din" and "chai" contains "hai", but neither is a whole word.
    expect(detectLanguage('dinner with chai', 'English')).toBe('English');
  });

  it('lets the message language override the fallback preference', () => {
    expect(detectLanguage('I have a headache', 'Hinglish')).toBe('English');
    expect(detectLanguage('I have a fever', 'Hindi')).toBe('English');
  });

  // Indian families use these English words inside Hindi all the time. One of them must not turn the
  // chat, and a red result with it, into English.
  it.each([
    'fever', 'headache', 'loose motion ho rahe', 'gas aur acidity', 'sir mein bhaari', 'BP high', 'khoon aa gaya',
    'sugar badh gayi', 'neend na aana', 'thakan', 'chest pain', 'vomiting since morning',
  ])('does not switch a Hindi or Hinglish chat to English for %p', (text) => {
    expect(detectLanguage(text, 'Hinglish')).toBe('Hinglish');
    expect(detectLanguage(text, 'Hindi')).not.toBe('English');
  });

  it('keeps a Hindi chat in Hindi for a bare English symptom, and follows clear Hinglish', () => {
    expect(detectLanguage('fever', 'Hindi')).toBe('Hindi');
    expect(detectLanguage('BP high', 'Hindi')).toBe('Hindi');
    expect(detectLanguage('khoon aa gaya', 'Hindi')).toBe('Hinglish');
  });

  it.each(['I feel better', 'It is getting worse', 'He has a cough', 'pain in my chest and left arm', 'My stomach hurts since the morning'])(
    'switches to English for a real English sentence: %p',
    (text) => {
      expect(detectLanguage(text, 'Hinglish')).toBe('English');
      expect(detectLanguage(text, 'Hindi')).toBe('English');
    },
  );

  it('does not count the same English word twice', () => {
    expect(detectLanguage('my my', 'Hinglish')).toBe('Hinglish');
  });

  it('stays in English for English symptom words in an English chat', () => {
    for (const text of ['fever', 'BP high', 'headache since morning']) expect(detectLanguage(text, 'English')).toBe('English');
  });

  it('reads "pet" and "lag" as English in an English chat, and as Hindi words otherwise', () => {
    expect(detectLanguage('My pet dog bit me', 'English')).toBe('English');
    expect(detectLanguage('jet lag', 'English')).toBe('English');
    expect(detectLanguage('pet dard', 'English')).toBe('Hinglish');
    expect(detectLanguage('pet kharab', 'Hindi')).toBe('Hinglish');
    expect(detectLanguage('My pet dog bit me and it is bleeding', 'Hinglish')).toBe('English');
  });

  it("reads a tapped answer as its own question bank's language", () => {
    for (const lang of LANGS) {
      for (const question of questionBanks[lang]) {
        for (const option of question.options) {
          for (const fallback of LANGS) expect({ option, lang: detectLanguage(option, fallback) }).toEqual({ option, lang });
        }
      }
    }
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
