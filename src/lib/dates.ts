// A date is a local-time string YYYY-MM-DD. This is the only file that does
// date arithmetic, and every function that needs today takes it as an
// argument, so tests fix the day they mean.

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Today, as the app writes it. The one place that reads the clock. */
export function today(): string {
  return dateString(new Date());
}

/** "2026-10-13" reads as "13 October 2026". */
export function formatDate(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return `${date} ${MONTHS[month - 1]} ${year}`;
}

/** Whether a date exists, which "1990-02-31" does not. */
export function isRealDate(day: string): boolean {
  const [year, month, date] = day.split('-').map(Number);
  return dateString(new Date(year, month - 1, date)) === day;
}

/** A date with no year, such as month 4 and day 15, reads as "15 April". */
export function formatDayAndMonth(month: number, day: number): string {
  return `${day} ${MONTHS[month - 1]}`;
}

/** How long ago a timestamp was, for the list on Home. A week or more reads as the date. */
export function formatTimeSince(timestamp: string | null, now: Date): string {
  if (timestamp === null) return '';
  const seconds = (now.getTime() - new Date(timestamp).getTime()) / 1000;
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(dayOf(timestamp));
}

/** Whether a timestamp is at most a number of days old. Exactly that many days ago still counts. */
export function isWithinDays(timestamp: string, days: number, now: Date): boolean {
  return now.getTime() - Date.parse(timestamp) <= days * 24 * 60 * 60 * 1000;
}

/** The local day of a timestamp. */
export function dayOf(timestamp: string): string {
  return dateString(new Date(timestamp));
}

/** The year and month a date sits in. */
export function monthOf(day: string): string {
  return day.slice(0, 7);
}

/** "2026-10" reads as "October 2026", for a month heading. */
export function formatMonth(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return `${MONTHS[number - 1]} ${year}`;
}

/** The day a number of days on, or back when the number is negative. */
export function addDays(day: string, days: number): string {
  const [year, month, date] = day.split('-').map(Number);
  return dateString(new Date(year, month - 1, date + days));
}

/**
 * The same day of the month a number of months on, and the last day of that
 * month when it is shorter. "2026-10-31" three months on is "2027-01-31",
 * while "2027-01-31" three months on is "2027-04-30".
 */
export function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split('-').map(Number);
  const wanted = month - 1 + months;
  const lastDay = new Date(year, wanted + 1, 0).getDate();
  return `${year + Math.floor(wanted / 12)}-${pad((((wanted % 12) + 12) % 12) + 1)}-${pad(Math.min(date, lastDay))}`;
}

/** The same month and day in another year. 29 February falls on the 28th in a year without one. */
export function inYear(day: string, year: number): string {
  const [, month, date] = day.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return `${year}-${pad(month)}-${pad(Math.min(date, lastDay))}`;
}

/** The days of a month's grid: whole weeks, Monday first, so the months beside it fill the ends. */
export function monthDays(month: string): string[] {
  const [year, number] = month.split('-').map(Number);
  const lead = (new Date(year, number - 1, 1).getDay() + 6) % 7;
  const length = Math.ceil((lead + new Date(year, number, 0).getDate()) / 7) * 7;
  return Array.from({ length }, (_, index) => dateString(new Date(year, number - 1, 1 - lead + index)));
}

function dateString(when: Date): string {
  return `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`;
}

function pad(part: number): string {
  return `${part}`.padStart(2, '0');
}
