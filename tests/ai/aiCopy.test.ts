import { aiConsentBody } from '../../src/ai/aiCopy';

describe('aiConsentBody', () => {
  it("names the relation's health details, and says the name is removed", () => {
    expect(aiConsentBody('Mother')).toBe(
      "To understand the conversation, Sukoon sends it and Mother's health details (age, conditions, medicines, allergies) to Google's Gemini AI. We remove their name from what we send. You can change this in Settings.",
    );
  });

  it.each(['Self', 'self', ' SELF ', 'Me', 'myself', 'Myself'])(
    'says "their" and not "%s\'s" when the relation is the account holder',
    (relation) => {
      const body = aiConsentBody(relation);

      expect(body).toBe(
        "To understand the conversation, Sukoon sends it and their health details (age, conditions, medicines, allergies) to Google's Gemini AI. We remove their name from what we send. You can change this in Settings.",
      );
    },
  );

  it('does not mistake a relation that merely contains those letters for the account holder', () => {
    expect(aiConsentBody('Selfless Uncle')).toContain("Selfless Uncle's health details");
  });
});
