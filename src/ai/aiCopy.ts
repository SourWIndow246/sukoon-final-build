// Words that tell the person a reply came from an AI. The chat and result screens show them.

/** The tag on every result the AI gave. */
export const AI_RESULT_TAG = 'AI suggestion — not a medical assessment';

/** The banner at the top of an AI chat. */
export const AI_BANNER = 'Smart chat by AI — not a doctor';

/** The question the first smart chat asks, before anything is sent anywhere. */
export const AI_CONSENT_TITLE = "Use Sukoon's smart chat?";

/** Relations that mean the account holder, who would read "Self's health details" oddly. */
const SELF_RELATIONS = ['self', 'me', 'myself'];

/** What is sent and to whom. The name is removed on the phone before anything leaves it. */
export const aiConsentBody = (relation: string) =>
  `To understand the conversation, Sukoon sends it and ${
    SELF_RELATIONS.includes(relation.trim().toLowerCase()) ? 'their' : `${relation}'s`
  } health details (age, conditions, medicines, allergies) to Google's Gemini AI. We remove their name from what we send. You can change this in Settings.`;

export const AI_CONSENT_ALLOW = 'Allow';
export const AI_CONSENT_DECLINE = 'Use the practice chat';
