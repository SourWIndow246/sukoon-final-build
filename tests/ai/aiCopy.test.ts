import * as copy from '../../src/ai/aiCopy';
import { aiConsentBody } from '../../src/ai/aiCopy';
import { LANGS } from '../../src/i18n/say';

describe('aiConsentBody', () => {
  it('says everything that is sent, to whom, that the names in the family list are taken out, and that it covers everyone', () => {
    const body = aiConsentBody();
    for (const sent of ['conversation', 'relation', 'age', 'gender', 'conditions', 'medicines', 'allergies', 'family history', 'last check-in', 'weather']) {
      expect(body).toContain(sent);
    }
    expect(body).toContain('Names of people in your family list are taken out first');
    expect(body).toContain("please don't type other names");
    expect(body).toContain('everyone in your family');
  });

  it.each(LANGS)('names the service, and no one in the family, in %s', (lang) => {
    expect(aiConsentBody(lang)).toContain('Groq');
    expect(aiConsentBody(lang)).not.toMatch(/Mother|Father|Self/);
  });
});

it('every line has its own words in Hindi script', () => {
  const lines = [
    copy.aiResting, copy.aiCarryOn, copy.aiReport, copy.aiConsentTitle, copy.aiConsentBody,
    copy.aiConsentAllow, copy.aiConsentDecline, copy.aiConsentDeclineNote,
  ];
  for (const line of lines) {
    expect(line('Hindi')).toMatch(/[\u0900-\u097F]/);
    expect(line('Hinglish')).not.toMatch(/[\u0900-\u097F]/);
    expect(line('Hinglish')).not.toBe(line('English'));
  }
});
