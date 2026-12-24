// The list as it is drawn: a heading for each day, then that day's check-ins, all on one vine.

import { formatDate } from '../domain/dateText';
import { timeAgo } from '../domain/timeAgo';
import type { Lang } from '../domain/types';
import { todayTitle, yesterdayTitle } from './historyCopy';
import type { HistoryItem } from './loadHistory';

export type DayEntry = {
  kind: 'day';
  key: string;
  /** "Today", "Yesterday", or the date. */
  title: string;
  /** The date under the first two; how long ago under the rest. */
  note: string;
};
export type CheckinEntry = {
  kind: 'checkin';
  key: string;
  item: HistoryItem;
  /** Which way the vine bends here, so it never looks ruled. */
  bend: boolean;
  /** The vine ends at this one. */
  last: boolean;
};
export type HistoryEntry = DayEntry | CheckinEntry;

function dayHeading(at: Date, now: Date, lang: Lang): Pick<DayEntry, 'title' | 'note'> {
  const date = formatDate(at, lang);
  const ago = timeAgo(at, now, 'English');
  if (ago === 'today') return { title: todayTitle(lang), note: date };
  if (ago === 'yesterday') return { title: yesterdayTitle(lang), note: date };
  return { title: date, note: timeAgo(at, now, lang) };
}

/** `items` newest first. `ends` is false while there are older ones to come, so the vine runs on. */
export function historyRows(items: HistoryItem[], now: Date, lang: Lang, ends: boolean): HistoryEntry[] {
  const rows: HistoryEntry[] = [];
  let day = '';
  items.forEach((item, at) => {
    const started = new Date(item.checkin.startedAt);
    const key = formatDate(started);
    if (key !== day) {
      day = key;
      rows.push({ kind: 'day', key: `day ${key}`, ...dayHeading(started, now, lang) });
    }
    rows.push({ kind: 'checkin', key: item.checkin.id, item, bend: at % 2 === 1, last: ends && at === items.length - 1 });
  });
  return rows;
}
