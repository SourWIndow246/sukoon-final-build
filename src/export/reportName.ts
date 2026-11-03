// The name the doctor's PDF is shared under. It carries the relation ("Papa"), never the person's
// name, the same as what the smart chat is told, so a file name in a chat or a Downloads folder
// does not say whose health it is.

import { localDay } from '../chat/engineChoice';

const MAX_RELATION_CHARS = 40;

/** `Sukoon-<relation>-<YYYY-MM-DD>.pdf`, with anything but Latin or Devanagari letters and digits turned into dashes. */
export function reportFileName(relation: string, now: Date): string {
  // No \p{} classes: explicit ranges are safe on every JavaScript engine the app runs on.
  const safe = relation
    .replace(/[^A-Za-z0-9ऀ-ॿ]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_RELATION_CHARS)
    .replace(/-+$/, '');
  return `Sukoon-${safe === '' ? 'Family' : safe}-${localDay(now)}.pdf`;
}
