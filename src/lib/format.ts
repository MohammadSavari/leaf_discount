// Dates use one fixed time zone, so the server and every device agree.
const ZONE = 'America/Toronto';
const DATE = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeZone: ZONE });
const DATE_TIME = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: ZONE });
const RELATIVE = new Intl.RelativeTimeFormat('en-CA', { numeric: 'auto' });

export const formatDate = (t: number) => DATE.format(t);
export const formatDateTime = (t: number) => `${DATE_TIME.format(t)} (Toronto time)`;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function formatAgo(t: number, now = Date.now()): string {
  const age = now - t;
  if (age < MINUTE) return 'just now';
  if (age < HOUR) return RELATIVE.format(-Math.floor(age / MINUTE), 'minute');
  if (age < DAY) return RELATIVE.format(-Math.floor(age / HOUR), 'hour');
  if (age < 60 * DAY) return RELATIVE.format(-Math.floor(age / DAY), 'day');
  return RELATIVE.format(-Math.floor(age / (30 * DAY)), 'month');
}
