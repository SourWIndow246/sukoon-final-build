import { QUESTION_COUNT, findOptionIndex, questionBanks } from '../../src/domain/questions';
import type { Lang } from '../../src/domain/types';

const LANGS: Lang[] = ['English', 'Hindi', 'Hinglish'];

describe('question banks', () => {
  it('has eight questions in every language', () => {
    expect(QUESTION_COUNT).toBe(8);
    for (const lang of LANGS) expect(questionBanks[lang]).toHaveLength(8);
  });

  // Scoring goes by option index, so every language must offer the same number of options in
  // the same order. If a bank drifts, a score would silently change with the language.
  it('offers the same number of options per question in every language', () => {
    const counts = (lang: Lang) => questionBanks[lang].map((q) => q.options.length);
    expect(counts('English')).toEqual([3, 0, 0, 3, 4, 3, 4, 3]);
    expect(counts('Hindi')).toEqual(counts('English'));
    expect(counts('Hinglish')).toEqual(counts('English'));
  });

  it('keeps the English options the scoring rule relies on in their places', () => {
    const english = questionBanks.English;
    expect(english[0].options).toEqual(['None of these', 'Yes · one of these', 'Not sure']);
    expect(english[3].options).toEqual([
      'Mild · usual activities okay',
      'Moderate · resting more',
      'Severe · cannot manage',
    ]);
    expect(english[4].options).toEqual(['Improving', 'Staying the same', 'Getting worse', 'Not sure']);
    expect(english[6].options).toEqual(['All as usual', 'Drinking or eating less', 'Much less urine', 'Not sure']);
  });

  it('asks the emergency question first, in all three languages', () => {
    expect(questionBanks.English[0].message).toMatch(/emergency warning signs/);
    expect(questionBanks.Hindi[0].message).toMatch(/सीने में लगातार दर्द/);
    expect(questionBanks.Hinglish[0].message).toMatch(/seene mein lagataar dard/);
  });

  it('has no empty message or option text', () => {
    for (const lang of LANGS) {
      for (const q of questionBanks[lang]) {
        expect(q.message.trim()).not.toBe('');
        for (const o of q.options) expect(o.trim()).not.toBe('');
      }
    }
  });
});

describe('findOptionIndex', () => {
  it('finds an option by its exact text, in any language', () => {
    expect(findOptionIndex(4, 'Getting worse')).toBe(2);
    expect(findOptionIndex(4, 'बढ़ रही है')).toBe(2);
    expect(findOptionIndex(4, 'Badh rahi hai')).toBe(2);
    expect(findOptionIndex(3, 'Severe · cannot manage')).toBe(2);
    expect(findOptionIndex(6, 'Peshab bahut kam hai')).toBe(2);
  });

  it('ignores case and surrounding spaces', () => {
    expect(findOptionIndex(4, '  getting WORSE \n')).toBe(2);
  });

  it('returns -1 for free text, partial text and another question\'s option', () => {
    expect(findOptionIndex(4, 'it is getting a bit worse')).toBe(-1);
    expect(findOptionIndex(4, 'Getting')).toBe(-1);
    expect(findOptionIndex(4, 'Moderate · resting more')).toBe(-1);
    expect(findOptionIndex(1, 'since last night')).toBe(-1);
  });

  it('returns -1 for a question that does not exist', () => {
    expect(findOptionIndex(-1, 'Getting worse')).toBe(-1);
    expect(findOptionIndex(8, 'Getting worse')).toBe(-1);
  });
});
