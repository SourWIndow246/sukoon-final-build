import { aiConsentBody } from '../../src/ai/aiCopy';

describe('aiConsentBody', () => {
  it('says the conversation and the family member\'s health details go to Groq or Gemini, that the name is taken out, and that it covers the whole family', () => {
    expect(aiConsentBody()).toBe(
      "To understand free replies, Sukoon sends the conversation and your family member's health details (age, conditions, medicines, allergies) to an AI service: Groq, or Google's Gemini when Groq is busy. We take their name out of what we send. This applies to everyone in your family; you can change it in Settings.",
    );
  });

  it('names no one: it is the same for every member, so no relation can be misread', () => {
    expect(aiConsentBody()).not.toMatch(/Mother|Father|Self/);
  });
});
