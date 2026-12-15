// What the result lists, card by card. The engine's words go in untouched; this only decides which
// cards there are, in what order, and what they are called.

import type { Lang, TriageSuggestion } from '../domain/types';
import {
  doTitle,
  howToWatchTitle,
  takeAlongItems,
  takeAlongTitle,
  watchForTitle,
  whoToSeeTitle,
  whyTitle,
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
 * watch for, how to watch it, and who to see. A card with nothing in it is left out. The titles are
 * in `lang`, the language the chat was in.
 */
export function resultSections(s: TriageSuggestion, lang: Lang = 'English'): Section[] {
  const all: Section[] = [
    { key: 'why', title: whyTitle(lang), items: s.reasons, bullets: true },
    { key: 'do', title: doTitle(s.light, lang), items: s.doNow, bullets: true },
    { key: 'take-along', title: takeAlongTitle(lang), items: s.light === 'red' ? takeAlongItems(lang) : [], bullets: true },
    { key: 'watch', title: watchForTitle(lang), items: s.watchFor, bullets: true },
    { key: 'how', title: howToWatchTitle(lang), items: s.howToWatch, bullets: true },
    { key: 'doctor', title: whoToSeeTitle(lang), items: [s.doctor], bullets: false },
  ];
  return all
    .map((section) => ({ ...section, items: section.items.filter((item) => item.trim() !== '') }))
    .filter((section) => section.items.length > 0);
}
