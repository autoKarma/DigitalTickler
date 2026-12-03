import type { LocalDate } from '@domain/model';

/** "Thu, Dec 10" in the user's language. LocalDate has no time zone, so read it as UTC. */
export function formatShortDate(date: LocalDate, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}
