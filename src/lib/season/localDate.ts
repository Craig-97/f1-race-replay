const OFFSET = /^(-)?(\d{1,2}):(\d{2})(?::(\d{2}))?$/;

/* "04:00:00" → 240, "-05:00:00" → -300 */
export const offsetMinutes = (gmtOffset: string) => {
  const match = OFFSET.exec(gmtOffset);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] ? -minutes : minutes;
};

/* The calendar date at the circuit, "2025-11-22" for a race starting 04:00 UTC in Las Vegas */
export const localDate = (time: number | string, gmtOffset: string) => {
  const ms = typeof time === 'number' ? time : Date.parse(time);
  return new Date(ms + offsetMinutes(gmtOffset) * 60_000).toISOString().slice(0, 10);
};

const DAY_TIME = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC'
});

/* The day and time at the circuit: "Sat 14:00" */
export const formatLocalTime = (time: string, gmtOffset: string) =>
  DAY_TIME.format(new Date(Date.parse(time) + offsetMinutes(gmtOffset) * 60_000)).replace(',', '');

const SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const LONG = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC'
});

/* "2025-12-07" → "7 Dec", or "7 Dec 2025" with `year` */
export const formatLocalDate = (date: string, { year = false }: { year?: boolean } = {}) =>
  (year ? LONG : SHORT).format(new Date(`${date}T00:00:00Z`));
