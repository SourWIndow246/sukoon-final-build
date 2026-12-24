// What the result lists, part by part. The engine's words go in untouched; this only decides which
// parts there are, in what order, and what they are called.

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
  /** Stable name of the part, whatever it is titled. */
  key: 'do' | 'take-along' | 'watch' | 'how' | 'doctor' | 'why';
  /** Also its heading. */
  title: string;
  items: readonly string[];
  /** Something to do now. These come first, together, and are drawn bigger; the rest is for reading after. */
  now: boolean;
};

/**
 * Top to bottom: what to do, (red) what to take along, what to watch for, how to watch it, who to see, and
 * last why. A worried person needs the next step before the reason. A part with nothing in it is left out.
 * The titles are in `lang`, the language the chat was in.
 */
export function resultSections(s: TriageSuggestion, lang: Lang = 'English'): Section[] {
  const all: Section[] = [
    { key: 'do', title: doTitle(s.light, lang), items: s.doNow, now: true },
    { key: 'take-along', title: takeAlongTitle(lang), items: s.light === 'red' ? takeAlongItems(lang) : [], now: true },
    { key: 'watch', title: watchForTitle(lang), items: s.watchFor, now: false },
    { key: 'how', title: howToWatchTitle(lang), items: s.howToWatch, now: false },
    { key: 'doctor', title: whoToSeeTitle(lang), items: [s.doctor], now: false },
    { key: 'why', title: whyTitle(lang), items: s.reasons, now: false },
  ];
  return all
    .map((section) => ({ ...section, items: section.items.filter((item) => item.trim() !== '') }))
    .filter((section) => section.items.length > 0);
}
