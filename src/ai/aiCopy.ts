// Words that tell the person a reply came from an AI. The chat and result screens show them.

/** The tag on every result the AI gave. */
export const AI_RESULT_TAG = 'AI suggestion — not a medical assessment';

/** The banner at the top of an AI chat. */
export const AI_BANNER = 'Smart chat by AI — not a doctor';

/** The question the first smart chat asks, before anything is sent anywhere. */
export const AI_CONSENT_TITLE = "Use Sukoon's smart chat?";

/**
 * What is sent and to whom. The choice is one switch for the whole account, so the words name no one
 * member and say it covers everyone. The name is taken out on the phone before anything leaves it.
 */
export const aiConsentBody = () =>
  "To understand free replies, Sukoon sends the conversation and your family member's health details (age, conditions, medicines, allergies) to Google's Gemini AI. We take their name out of what we send. This applies to everyone in your family; you can change it in Settings.";

export const AI_CONSENT_ALLOW = 'Allow';
export const AI_CONSENT_DECLINE = 'Use the practice chat';
