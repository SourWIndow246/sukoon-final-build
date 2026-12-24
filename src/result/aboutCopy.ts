// Words of the result page that are made from something else: when it was, whose it is, the weather then.

import { formatDate } from '../domain/dateText';
import { lightHeadline, lightLabel } from '../domain/lightWords';
import { timeAgo } from '../domain/timeAgo';
import type { Lang, TriageSuggestion } from '../domain/types';
import { say } from '../i18n/say';
import type { Weather } from '../weather/weather';

/** "20 Dec 2026 · 4 days ago", so an old result never looks like today's. */
export function whenLine(startedAt: string, now: Date, lang: Lang): string {
  const at = new Date(startedAt);
  return `${formatDate(at, lang)} · ${timeAgo(at, now, lang)}`;
}

/** The weather the check-in was made in. The chat says "now"; a result is read again weeks later. */
export function weatherThen({ tempC, feelsLikeC }: Weather, lang: Lang): string {
  return say(
    lang,
    `Weather at the time: ${tempC}°C, felt like ${feelsLikeC}°C.`,
    `उस समय का मौसम: ${tempC}°C, ${feelsLikeC}°C जैसा लग रहा था।`,
    `Us samay ka mausam: ${tempC}°C, ${feelsLikeC}°C jaisa lag raha tha.`,
  );
}

const bare = (text: string) => text.trim().replace(/[.!।]+$/, '').toLowerCase();

/** The engine's own heading, or null when it only repeats what the page has just said. */
export function engineHeading({ heading, light }: TriageSuggestion, lang: Lang): string | null {
  const said = [lightHeadline(light, lang), lightLabel(light, lang), ''].map(bare);
  return said.includes(bare(heading)) ? null : heading;
}
