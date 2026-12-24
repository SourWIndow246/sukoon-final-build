/** @jest-environment node */
// The prescription consent says only what Sukoon itself can promise: it keeps nothing on its own
// server. What happens at Google is Google's, so the words make no claim about it.

import { rxConsentBody } from '../../src/prescriptions/rxCopy';

describe('the prescription consent', () => {
  it('says Sukoon keeps nothing on its server, and claims nothing for anyone else', () => {
    expect(rxConsentBody('English')).toBe(
      "To read the prescription, Sukoon sends the photo to an AI service called Groq. Prescriptions often show the patient's name and the doctor's. Sukoon keeps nothing on its server. You can change this in Settings.",
    );
    expect(rxConsentBody('English')).not.toContain('Nothing is kept');
  });
});
