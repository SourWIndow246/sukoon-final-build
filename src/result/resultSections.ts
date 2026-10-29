// What the result lists, card by card. The engine's words go in untouched; this only decides which
// cards there are, in what order, and what they are called.

import type { TriageSuggestion } from '../domain/types';
import {
  HOW_TO_WATCH,
  TAKE_ALONG,
  TAKE_ALONG_ITEMS,
  WATCH_FOR,
  WHO_TO_SEE,
  WHY,
  doTitle,
} from './resultCopy';

export type Section = {
  /** Stable name of the card, whatever it is titled. */
  key: 'why' | 'do' | 'take-along' | 'watch' | 'how' | 'doctor';
  /** Also the card's heading. */
  title: string;
  items: readonly string[];
  /** A list of steps gets bullets; a single line (who to see) does not. */
  bullets: boolean;
};

/**
 * The cards under the heading, top to bottom: why, what to do, (red) what to take along, what to
 * watch for, how to watch it, and who to see. A card with nothing in it is left out.
 */
export function resultSections(s: TriageSuggestion): Section[] {
  const all: Section[] = [
    { key: 'why', title: WHY, items: s.reasons, bullets: true },
    { key: 'do', title: doTitle(s.light), items: s.doNow, bullets: true },
    { key: 'take-along', title: TAKE_ALONG, items: s.light === 'red' ? TAKE_ALONG_ITEMS : [], bullets: true },
    { key: 'watch', title: WATCH_FOR, items: s.watchFor, bullets: true },
    { key: 'how', title: HOW_TO_WATCH, items: s.howToWatch, bullets: true },
    { key: 'doctor', title: WHO_TO_SEE, items: [s.doctor], bullets: false },
  ];
  return all
    .map((section) => ({ ...section, items: section.items.filter((item) => item.trim() !== '') }))
    .filter((section) => section.items.length > 0);
}
