// Words that tell the person a reply came from an AI. The chat and result screens show them.

import { pick } from '../domain/language';
import type { Lang } from '../domain/types';

/** The tag on every result the AI gave. */
export const AI_RESULT_TAG = 'AI suggestion — not a medical assessment';

/** The banner at the top of an AI chat. */
/** The chat's notice once the account has used today's smart-chat replies. */
export const AI_RESTING = 'Smart chat is resting until tomorrow. You can carry on with the practice chat.';
export const AI_CARRY_ON = 'Carry on with practice chat';

export const AI_BANNER = 'Smart chat by AI — not a doctor';
/** Opens the email app to report the latest AI reply (Google Play asks for a way to flag AI text). */
export const AI_REPORT = 'Report a reply';

/** The banner again in the person's language, shown beneath the English one. English needs none. */
export function aiNote(lang: Lang): string | null {
  return pick<string | null>(lang, null, 'AI से बातचीत — डॉक्टर नहीं', 'AI se baatcheet — doctor nahi');
}

/** The question the first smart chat asks, before anything is sent anywhere. */
export const AI_CONSENT_TITLE = "Use Sukoon's smart chat?";

/**
 * What is sent and to whom. The choice is one switch for the whole account, so the words name no one
 * member and say it covers everyone. The name is taken out on the phone before anything leaves it.
 */
export const aiConsentBody = () =>
  "To understand free replies, Sukoon sends the conversation and your family member's health details (age, conditions, medicines, allergies) to an AI service: Groq, or Google's Gemini when Groq is busy. We take their name out of what we send. This applies to everyone in your family; you can change it in Settings.";

export const AI_CONSENT_ALLOW = 'Allow';
export const AI_CONSENT_DECLINE = 'Use the practice chat';
