// Dates use one fixed time zone, so the server and every device agree.
const ZONE = 'America/Toronto';
const DATE = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeZone: ZONE });
const DATE_TIME = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: ZONE });
const RELATIVE = new Intl.RelativeTimeFormat('en-CA', { numeric: 'auto' });

export const formatDate = (t: number) => DATE.format(t);
export const formatMoment = (t: number) => DATE_TIME.format(t);
export const formatDateTime = (t: number) => `${formatMoment(t)} (Toronto time)`;

// The day in Toronto as 2026-12-31, the form that date fields use. Such days sort as text.
const DAY_PARTS = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: ZONE });
export function dayOf(t: number): string {
  const parts = Object.fromEntries(DAY_PARTS.formatToParts(t).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// Noon UTC is the same day in Toronto.
export const formatDay = (day: string) => formatDate(Date.parse(`${day}T12:00:00Z`));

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
