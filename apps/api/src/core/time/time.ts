import { TZDate } from '@date-fns/tz';
import { addDays, format, startOfWeek } from 'date-fns';

/**
 * Time conventions (see also ./validators.ts):
 * - instants are stored as TIMESTAMPTZ and travel through the API as ISO 8601 UTC strings
 *   (`2026-12-11T13:00:00.000Z`);
 * - each user has an IANA time zone (users.timezone); local dates and times exist only to
 *   interpret what a user means ("Monday at 10:00") or to group results by their local day;
 * - a local day or week is a half-open range of instants [start, end), whose length can be
 *   23 or 25 hours around daylight-saving changes.
 */

/** A local calendar date, `YYYY-MM-DD`. */
export type LocalDate = string;

/** A half-open range of instants: start <= t < end. */
export interface InstantRange {
  start: Date;
  end: Date;
}

const LOCAL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `Area/Location` style names, each segment capitalized: `UTC`, `America/Argentina/Buenos_Aires`. */
const ZONE_NAME = /^[A-Z][A-Za-z0-9_+-]*(\/[A-Z][A-Za-z0-9_+-]*)*$/;

/**
 * True for IANA zone names this runtime knows, such as `America/Argentina/Buenos_Aires` or `UTC`.
 * Rejects what Intl would also accept but is not a zone name: offsets (`+03:00`) and other
 * spellings (`utc`). Intl.supportedValuesOf('timeZone') is not used as the list, because it
 * holds CLDR's names (`America/Buenos_Aires`) and omits current IANA ones.
 */
export function isIanaTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 50 || !ZONE_NAME.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** True for a real calendar date written `YYYY-MM-DD` (2026-02-30 is false). */
export function isLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string') return false;
  const match = LOCAL_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** The local calendar date of an instant in a time zone. */
export function toLocalDate(instant: Date, timeZone: string): LocalDate {
  return format(new TZDate(instant, timeZone), 'yyyy-MM-dd');
}

/** The instants covering one local day in a time zone, e.g. for "lessons on 11 December". */
export function localDayRange(date: LocalDate, timeZone: string): InstantRange {
  const start = startOfLocalDay(date, timeZone);
  return { start: new Date(start.getTime()), end: new Date(addDays(start, 1).getTime()) };
}

/**
 * The instants covering the local week that contains `date`, for the weekly calendar.
 * Weeks start on Monday by default (ISO 8601, as in Argentina and most of Europe).
 */
export function localWeekRange(
  date: LocalDate,
  timeZone: string,
  weekStartsOn: 0 | 1 = 1,
): InstantRange {
  const start = startOfWeek(startOfLocalDay(date, timeZone), { weekStartsOn });
  return { start: new Date(start.getTime()), end: new Date(addDays(start, 7).getTime()) };
}

function startOfLocalDay(date: LocalDate, timeZone: string): TZDate {
  if (!isLocalDate(date)) throw new RangeError(`Not a YYYY-MM-DD date: ${String(date)}`);
  if (!isIanaTimeZone(timeZone)) throw new RangeError(`Not an IANA time zone: ${String(timeZone)}`);
  const [year, month, day] = date.split('-').map(Number);
  return new TZDate(year, month - 1, day, timeZone);
}
