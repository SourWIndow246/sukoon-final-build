/** @jest-environment node */
// The prescription consent says only what Sukoon itself can promise: it keeps nothing on its own
// server. What happens at Google is Google's, so the words make no claim about it.

import { RX_CONSENT_BODY } from '../../src/prescriptions/rxCopy';

describe('the prescription consent', () => {
  it('says Sukoon keeps nothing on its server, and claims nothing for anyone else', () => {
    expect(RX_CONSENT_BODY).toBe(
      "To read the prescription, Sukoon sends the photo to an AI service: Groq, or Google's Gemini when Groq is busy. Prescriptions often show the patient's name and the doctor's. Sukoon keeps nothing on its server. You can change this in Settings.",
    );
    expect(RX_CONSENT_BODY).not.toContain('Nothing is kept');
  });
});
