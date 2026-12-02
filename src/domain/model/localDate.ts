/**
 * A calendar day with no time or time zone, stored as `YYYY-MM-DD` (D-046).
 *
 * Due dates and completion days are days on the user's wall calendar. Storing them as
 * plain strings means they never shift when the time zone or daylight saving changes,
 * and they sort correctly as strings.
 */
export type LocalDate = string & { readonly __brand: 'LocalDate' };

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string') return false;
  const match = PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

/** Checks and brands a `YYYY-MM-DD` string. Throws `RangeError` if it is not a real day. */
export function localDate(value: string): LocalDate {
  if (!isLocalDate(value)) throw new RangeError(`Invalid local date: ${value}`);
  return value;
}

const pad = (n: number, width: number) => String(n).padStart(width, '0');

/** The day on the local calendar at the given instant. */
export function toLocalDate(instant: Date): LocalDate {
  if (Number.isNaN(instant.getTime())) throw new RangeError('Invalid Date');
  return `${pad(instant.getFullYear(), 4)}-${pad(instant.getMonth() + 1, 2)}-${pad(
    instant.getDate(),
    2,
  )}` as LocalDate;
}

/** Negative if `a` is earlier, positive if later, 0 if the same day. */
export function compareLocalDates(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
