import type { Card, LocalDate } from '@domain/model';
import { daysBetween } from '@domain/tabs';

/** The tag on a recurring card pulled to an earlier day (D-102). */
export interface PulledLabel {
  /** Shown: "From Sat", or "From Dec 19" when its day is a week or more away. */
  short: string;
  /** Read out: "Pulled from Saturday", or "Pulled from December 19". */
  full: string;
}

const format = (date: LocalDate, options: Intl.DateTimeFormatOptions, locale?: string) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );

/** The tag for `card` on `today`, or undefined when it wasn't pulled. */
export function pulledLabel(
  card: Pick<Card, 'pulledFrom'>,
  today: LocalDate,
  locale?: string,
): PulledLabel | undefined {
  const from = card.pulledFrom;
  if (from === null) return undefined;
  const soon = daysBetween(today, from) < 7;
  const short = soon
    ? format(from, { weekday: 'short' }, locale)
    : format(from, { month: 'short', day: 'numeric' }, locale);
  const full = soon
    ? format(from, { weekday: 'long' }, locale)
    : format(from, { month: 'long', day: 'numeric' }, locale);
  return { short: `From ${short}`, full: `Pulled from ${full}` };
}
