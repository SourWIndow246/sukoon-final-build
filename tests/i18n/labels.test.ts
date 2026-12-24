// Labels for stored choices: the stored English word never changes, only what the screen shows.

import { FAMILY_FLAGS, familyCondition } from '../../src/domain/family';
import { ALLERGY_SUGGESTIONS, CONDITION_SUGGESTIONS, GENDERS, KINDS, QUICK_RELATIONS } from '../../src/domain/memberForm';
import type { Lang } from '../../src/domain/types';
import { LANGS, allergyLabel, conditionLabel, genderLabel, kindLabel, relationLabel } from '../../src/i18n';
import { MORE_RELATIONS } from '../../src/member/relations';

const DEVANAGARI = /[ऀ-ॿ]/;
type Label = (stored: string, lang: Lang) => string;

const CHOICES: [string, Label, readonly string[]][] = [
  ['relation', relationLabel, [...QUICK_RELATIONS, ...MORE_RELATIONS, 'Father', 'Mother', 'Grandfather', 'Grandmother']],
  ['gender', genderLabel, GENDERS],
  ['kind', kindLabel, KINDS],
  ['condition', conditionLabel, [...CONDITION_SUGGESTIONS, ...FAMILY_FLAGS, 'High BP']],
  ['allergy', allergyLabel, ALLERGY_SUGGESTIONS],
];

describe.each(CHOICES)('%s labels', (_kind, label, choices) => {
  it.each([...choices])('%p has a Hindi label in Devanagari and a Hinglish one in Roman letters', (stored) => {
    expect(label(stored, 'Hindi')).toMatch(DEVANAGARI);
    expect(label(stored, 'Hindi')).not.toMatch(/[a-z]/i);
    for (const lang of ['English', 'Hinglish'] as const) {
      expect(label(stored, lang)).toMatch(/[a-z]/i);
      expect(label(stored, lang)).not.toMatch(DEVANAGARI);
    }
  });

  it('shows words the family typed as they typed them, in every language', () => {
    for (const lang of LANGS) {
      for (const typed of ['Bua ji', 'गठिया', '', 'constructor']) expect(label(typed, lang)).toBe(typed);
    }
  });
});

describe('labels that need care', () => {
  it('does not turn a stored "BP" into high BP', () => {
    expect(conditionLabel('BP', 'English')).toBe('BP');
    expect(conditionLabel('BP', 'Hindi')).toBe('बीपी');
  });

  it('calls the family flag and the condition for high BP the same thing', () => {
    for (const lang of LANGS) expect(conditionLabel('hypertension', lang)).toBe(conditionLabel('High BP', lang));
    expect(familyCondition('High BP')).toBe('hypertension');
  });

  it('shows Self as me, and nothing chosen for gender as a dash', () => {
    expect(LANGS.map((lang) => relationLabel('Self', lang))).toEqual(['Me', 'Main', 'मैं']);
    for (const lang of LANGS) expect(genderLabel('Unspecified', lang)).toBe('—');
  });

  it('finds a stored value whatever its case', () => {
    expect(conditionLabel('Diabetes', 'Hindi')).toBe(conditionLabel('diabetes', 'Hindi'));
  });
});
