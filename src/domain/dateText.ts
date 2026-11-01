// Dates and times as plain English text, the same on every phone. Written by hand rather than with
// Intl so a check-in reads "20 Oct 2026" whatever the phone's region or its Intl support.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const HOURS_ON_CLOCK = 12;

/** "20 Oct 2026", in the phone's own time zone. */
export function formatDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * A stored day, "2026-10-12", as "12 Oct 2026". Built from its own parts, never parsed as a
 * timestamp, so it cannot slip a day in a time zone behind UTC.
 */
export function formatDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return formatDate(new Date(year, month - 1, date));
}

/** "3:30 pm": a 12-hour clock, with midnight as 12 am and noon as 12 pm. */
export function formatTime(date: Date): string {
  const hour = date.getHours() % HOURS_ON_CLOCK || HOURS_ON_CLOCK;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hour}:${minutes} ${date.getHours() < HOURS_ON_CLOCK ? 'am' : 'pm'}`;
}

/** "20 Oct 2026, 3:30 pm". */
export function formatDateTime(date: Date): string {
  return `${formatDate(date)}, ${formatTime(date)}`;
}
