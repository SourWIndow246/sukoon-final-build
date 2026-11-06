// Reporting an AI reply: Google Play asks apps that show AI-written text to let people flag it.
// Sukoon opens the person's email app with the reply filled in, addressed to the contact in the
// privacy policy. Nothing is sent unless they send it, and nothing is kept on Sukoon's server.

import { CONTACT_EMAIL } from '../legal/links';

/** Long enough for any one reply; an email link much longer than this can fail to open. */
const MAX_QUOTED = 1200;

const SUBJECT = 'Report a Sukoon AI reply';

/** The `mailto:` link for reporting `reply`, with the finished chat's result when there is one. */
export function reportReplyUrl(reply: string, result?: { light: string; heading: string }): string {
  const quoted = reply.length > MAX_QUOTED ? `${reply.slice(0, MAX_QUOTED)}…` : reply;
  const lines = ['What was wrong with this reply?', '', '', '— The reply —', quoted];
  if (result) lines.push('', `Result: ${result.light} — ${result.heading}`);
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(lines.join('\n'))}`;
}
